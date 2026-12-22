import type { FastifyPluginAsync } from "fastify";
import { validationError } from "../errors.js";
import { parseUtcInstant } from "../instant.js";
import { readBody, readRequiredText } from "../input.js";
import { assertBookableStart, listSlots, MINUTE_MS } from "../slots.js";
import { findMeetingType, listMeetingTypes, reserveSlot, type Store } from "../store.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOPIC_MAX_LENGTH = 100;
const PHONE_SEPARATORS = /[\s().-]/g;
const PHONE = /^\+\d{7,15}$/;

function readQueryText(value: unknown, field: string): string {
  if (typeof value !== "string" || value === "") {
    throw validationError(`Параметр «${field}» обязателен`);
  }
  return value;
}

function readQueryInstant(value: unknown, field: string): number {
  return parseUtcInstant(readQueryText(value, field), field);
}

function readEmail(value: unknown): string {
  const email = readRequiredText(value, "email");
  if (!EMAIL.test(email)) {
    throw validationError("Поле «email» должно быть корректным адресом");
  }
  return email;
}

function readTopic(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw validationError("Поле «topic» должно быть строкой");
  }
  const topic = value.trim();
  if (topic === "") {
    return null;
  }
  if (Array.from(topic).length > TOPIC_MAX_LENGTH) {
    throw validationError(`Поле «topic» — не больше ${TOPIC_MAX_LENGTH} символов`);
  }
  return topic;
}

function readPhone(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw validationError("Поле «phone» должно быть строкой");
  }
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  const phone = trimmed.replace(PHONE_SEPARATORS, "");
  if (!PHONE.test(phone)) {
    throw validationError(
      "Поле «phone» должно быть номером в международном формате: от 7 до 15 цифр, начиная с «+»",
    );
  }
  return phone;
}

export const guestRoutes: FastifyPluginAsync<{ store: Store }> = async (app, { store }) => {
  app.get("/guest/meeting-types", async () => listMeetingTypes(store));
  app.get("/guest/owner", async () => ({ displayName: store.ownerDisplayName }));

  app.get<{ Querystring: Record<string, unknown> }>("/guest/slots", async (request) => {
    const query = request.query;
    const typeId = readQueryText(query.typeId, "typeId");
    const from = readQueryInstant(query.from, "from");
    const to = readQueryInstant(query.to, "to");
    const meetingType = findMeetingType(store, typeId);

    return listSlots({
      duration: meetingType.duration,
      from,
      to,
      now: Date.now(),
      meetings: store.meetings,
    });
  });

  app.post("/guest/meetings", async (request, reply) => {
    const data = readBody(request.body);
    const typeId = readRequiredText(data.typeId, "typeId");
    const start = parseUtcInstant(data.start, "start");
    const guestName = readRequiredText(data.name, "имя");
    const guestEmail = readEmail(data.email);
    const topic = readTopic(data.topic);
    const phone = readPhone(data.phone);
    const meetingType = findMeetingType(store, typeId);

    assertBookableStart({ duration: meetingType.duration, start, now: Date.now() });
    const meeting = reserveSlot(store, {
      typeId,
      start,
      end: start + meetingType.duration * MINUTE_MS,
      guestName,
      guestEmail,
      phone,
      topic,
    });

    return reply.code(201).send({
      id: meeting.id,
      start: new Date(meeting.start).toISOString(),
      end: new Date(meeting.end).toISOString(),
      typeName: meetingType.name,
      duration: meetingType.duration,
      ownerDisplayName: store.ownerDisplayName,
      guestName: meeting.guestName,
      guestEmail: meeting.guestEmail,
      phone: meeting.phone ?? null,
      topic: meeting.topic,
    });
  });
};
