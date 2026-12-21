import type { FastifyPluginAsync } from "fastify";
import { validationError } from "../errors.js";
import { readBody, readRequiredText } from "../input.js";
import {
  createMeetingType,
  deleteMeetingType,
  findMeetingType,
  listMeetingTypes,
  listUpcomingMeetings,
  setOwnerDisplayName,
  type MeetingTypeFields,
  type Store,
  updateMeetingType,
} from "../store.js";

const MIN_DURATION = 15;
const MAX_DURATION = 480;

function readDuration(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < MIN_DURATION ||
    value > MAX_DURATION
  ) {
    throw validationError(
      `Длительность должна быть целым числом от ${MIN_DURATION} до ${MAX_DURATION} минут`,
    );
  }
  return value;
}

function parseMeetingTypeFields(body: unknown): MeetingTypeFields {
  const data = readBody(body);
  return {
    name: readRequiredText(data.name, "название"),
    description: readRequiredText(data.description, "описание"),
    duration: readDuration(data.duration),
  };
}

function parseMeetingTypePatch(body: unknown): Partial<MeetingTypeFields> {
  const data = readBody(body);
  const patch: Partial<MeetingTypeFields> = {};
  if (data.name !== undefined) {
    patch.name = readRequiredText(data.name, "название");
  }
  if (data.description !== undefined) {
    patch.description = readRequiredText(data.description, "описание");
  }
  if (data.duration !== undefined) {
    patch.duration = readDuration(data.duration);
  }
  return patch;
}

function parseDisplayName(body: unknown): string {
  return readRequiredText(readBody(body).displayName, "отображаемое имя");
}

export const ownerRoutes: FastifyPluginAsync<{ store: Store }> = async (app, { store }) => {
  app.get("/owner/meeting-types", async () => listMeetingTypes(store));

  app.post("/owner/meeting-types", async (request, reply) => {
    const meetingType = createMeetingType(store, parseMeetingTypeFields(request.body));
    return reply.code(201).send(meetingType);
  });

  app.get("/owner/meetings", async () => listUpcomingMeetings(store, Date.now()));

  app.get("/owner/settings", async () => ({ displayName: store.ownerDisplayName }));

  app.put("/owner/settings", async (request) => {
    const displayName = setOwnerDisplayName(store, parseDisplayName(request.body));
    return { displayName };
  });

  app.patch<{ Params: { id: string } }>("/owner/meeting-types/:id", async (request) => {
    // 404 проверяем до разбора тела: неизвестный тип отвечает 404 даже при неверном теле.
    findMeetingType(store, request.params.id);
    const patch = parseMeetingTypePatch(request.body);
    return updateMeetingType(store, request.params.id, patch, Date.now());
  });

  app.delete<{ Params: { id: string } }>("/owner/meeting-types/:id", async (request, reply) => {
    deleteMeetingType(store, request.params.id, Date.now());
    return reply.code(204).send();
  });
};
