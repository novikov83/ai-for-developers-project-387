import { randomUUID } from "node:crypto";
import { conflictError, notFoundError } from "./errors.js";

export type MeetingType = {
  id: string;
  name: string;
  description: string;
  duration: number;
};

export type MeetingTypeFields = Omit<MeetingType, "id">;

export type Meeting = {
  id: string;
  typeId: string;
  start: number;
  end: number;
  guestName: string;
  guestEmail: string;
  phone: string | null;
  topic: string | null;
};

export type Store = {
  meetingTypes: MeetingType[];
  ownerDisplayName: string;
  meetings: Meeting[];
};

export const DEFAULT_OWNER_DISPLAY_NAME = "Владелец календаря";

export function createStore(): Store {
  return {
    meetingTypes: [
      {
        id: "standard",
        name: "Стандартная встреча",
        description: "Обычный разговор на 30 минут",
        duration: 30,
      },
      {
        id: "short",
        name: "Короткая встреча",
        description: "Быстрый разговор на 15 минут",
        duration: 15,
      },
    ],
    ownerDisplayName: DEFAULT_OWNER_DISPLAY_NAME,
    meetings: [],
  };
}

export function isBusy(meetings: Meeting[], start: number, end: number): boolean {
  return meetings.some((meeting) => start < meeting.end && end > meeting.start);
}

export function isUpcoming(meeting: Meeting, now: number): boolean {
  return meeting.end > now;
}

export function assertNoUpcomingMeetings(store: Store, typeId: string, now: number): void {
  if (store.meetings.some((meeting) => meeting.typeId === typeId && isUpcoming(meeting, now))) {
    throw conflictError("На этот тип есть предстоящие встречи: изменить или удалить его нельзя");
  }
}

export function reserveSlot(store: Store, meeting: Omit<Meeting, "id">): Meeting {
  if (isBusy(store.meetings, meeting.start, meeting.end)) {
    throw conflictError("Слот уже занят");
  }
  const reserved = { id: randomUUID(), ...meeting };
  store.meetings.push(reserved);
  return reserved;
}

export function listUpcomingMeetings(store: Store, now: number) {
  return store.meetings
    .filter((meeting) => isUpcoming(meeting, now))
    .sort((a, b) => a.start - b.start)
    .map((meeting) => ({
      id: meeting.id,
      start: new Date(meeting.start).toISOString(),
      end: new Date(meeting.end).toISOString(),
      typeId: meeting.typeId,
      typeName: findMeetingType(store, meeting.typeId).name,
      guestName: meeting.guestName,
      guestEmail: meeting.guestEmail,
      phone: meeting.phone ?? null,
      topic: meeting.topic,
    }));
}

export function listMeetingTypes(store: Store): MeetingType[] {
  return [...store.meetingTypes].sort((a, b) => a.duration - b.duration);
}

export function findMeetingType(store: Store, id: string): MeetingType {
  const meetingType = store.meetingTypes.find((type) => type.id === id);
  if (!meetingType) {
    throw notFoundError("Тип встречи не найден");
  }
  return meetingType;
}

export function createMeetingType(store: Store, fields: MeetingTypeFields): MeetingType {
  const meetingType = { id: randomUUID(), ...fields };
  store.meetingTypes.push(meetingType);
  return meetingType;
}

export function updateMeetingType(
  store: Store,
  id: string,
  patch: Partial<MeetingTypeFields>,
  now: number,
): MeetingType {
  const meetingType = findMeetingType(store, id);
  assertNoUpcomingMeetings(store, meetingType.id, now);
  return Object.assign(meetingType, patch);
}

export function deleteMeetingType(store: Store, id: string, now: number): void {
  const meetingType = findMeetingType(store, id);
  assertNoUpcomingMeetings(store, meetingType.id, now);
  store.meetingTypes.splice(store.meetingTypes.indexOf(meetingType), 1);
}

export function setOwnerDisplayName(store: Store, displayName: string): string {
  store.ownerDisplayName = displayName;
  return store.ownerDisplayName;
}
