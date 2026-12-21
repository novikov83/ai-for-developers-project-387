import { useEffect, useState } from "react";
import { Badge, Button, Group, Loader, Stack, Text } from "@mantine/core";
import { apiRequest } from "./api";
import { RetryAlert } from "./RetryAlert";
import { addDays, formatDayTitle, formatTime, zonedMidnight, type DateKey } from "./zonedTime";

export type Slot = {
  start: string;
  end: string;
  available: boolean;
};

type SlotsState = { status: "loading" } | { status: "ok"; slots: Slot[] } | { status: "error" };

type GuestSlotsProps = {
  typeId: string;
  date: DateKey | null;
  timeZone: string;
  selectedStart: string | null;
  reloadKey: number;
  onSelect: (slot: Slot) => void;
};

export function GuestSlots({
  typeId,
  date,
  timeZone,
  selectedStart,
  reloadKey,
  onSelect,
}: GuestSlotsProps) {
  if (date === null) {
    return <Text c="dimmed">Выберите дату в календаре</Text>;
  }

  return (
    <DaySlots
      key={`${date}|${timeZone}|${reloadKey}`}
      typeId={typeId}
      date={date}
      timeZone={timeZone}
      selectedStart={selectedStart}
      onSelect={onSelect}
    />
  );
}

type DaySlotsProps = {
  typeId: string;
  date: DateKey;
  timeZone: string;
  selectedStart: string | null;
  onSelect: (slot: Slot) => void;
};

function DaySlots({ typeId, date, timeZone, selectedStart, onSelect }: DaySlotsProps) {
  const [state, setState] = useState<SlotsState>({ status: "loading" });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let ignore = false;
    const from = new Date(zonedMidnight(date, timeZone)).toISOString();
    const to = new Date(zonedMidnight(addDays(date, 1), timeZone)).toISOString();
    const query = new URLSearchParams({ typeId, from, to });

    apiRequest<Slot[]>("GET", `/guest/slots?${query}`)
      .then((slots) => {
        if (!ignore) {
          setState({ status: "ok", slots });
        }
      })
      .catch(() => {
        if (!ignore) {
          setState({ status: "error" });
        }
      });

    return () => {
      ignore = true;
    };
  }, [typeId, date, timeZone, retryCount]);

  const retry = () => {
    setState({ status: "loading" });
    setRetryCount((value) => value + 1);
  };

  return (
    <Stack gap="sm">
      <Text fw={600} tt="capitalize">
        {formatDayTitle(date)}
      </Text>
      {state.status === "loading" && <Loader size="sm" />}
      {state.status === "error" && (
        <RetryAlert title="Не удалось загрузить слоты" onRetry={retry} />
      )}
      {state.status === "ok" && state.slots.length === 0 && (
        <Text c="dimmed">На этот день слотов нет</Text>
      )}
      {state.status === "ok" &&
        state.slots.map((slot) => {
          const selected = slot.start === selectedStart;
          return (
            <Group key={slot.start} justify="space-between" wrap="nowrap">
              <Button
                variant={selected ? "filled" : "default"}
                disabled={!slot.available}
                aria-pressed={selected}
                onClick={() => onSelect(slot)}
              >
                {formatTime(Date.parse(slot.start), timeZone)} –{" "}
                {formatTime(Date.parse(slot.end), timeZone)}
              </Button>
              {slot.available ? (
                <Badge color="green" variant="light">
                  свободно
                </Badge>
              ) : (
                <Badge color="gray" variant="light">
                  занято
                </Badge>
              )}
            </Group>
          );
        })}
    </Stack>
  );
}
