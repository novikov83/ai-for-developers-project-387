import { useState } from "react";
import { Button, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import {
  dateKeyAt,
  dateKeyOf,
  formatMonthTitle,
  isInMeetingWindow,
  parseDateKey,
  type DateKey,
} from "./zonedTime";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

type Month = { year: number; month: number };

function shiftMonth({ year, month }: Month, delta: number): Month {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

type GuestCalendarProps = {
  timeZone: string;
  selectedDate: DateKey | null;
  onSelect: (date: DateKey) => void;
};

export function GuestCalendar({ timeZone, selectedDate, onSelect }: GuestCalendarProps) {
  const [now] = useState(() => Date.now());
  const [visibleMonth, setVisibleMonth] = useState<Month>(() => {
    const { year, month } = parseDateKey(dateKeyAt(now, timeZone));
    return { year, month };
  });
  const { year, month } = visibleMonth;

  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const leadingBlanks = Array.from({ length: firstWeekday }, (_, index) => `blank-${index}`);
  const days = Array.from({ length: daysInMonth }, (_, index) => dateKeyOf(year, month, index + 1));

  return (
    <Stack gap="sm">
      <Group justify="space-between">
        <Button
          variant="subtle"
          aria-label="Предыдущий месяц"
          onClick={() => setVisibleMonth((current) => shiftMonth(current, -1))}
        >
          ‹
        </Button>
        <Text fw={600} tt="capitalize">
          {formatMonthTitle(year, month)}
        </Text>
        <Button
          variant="subtle"
          aria-label="Следующий месяц"
          onClick={() => setVisibleMonth((current) => shiftMonth(current, 1))}
        >
          ›
        </Button>
      </Group>
      <SimpleGrid cols={7} spacing={4}>
        {WEEKDAYS.map((weekday) => (
          <Text key={weekday} ta="center" size="sm" c="dimmed">
            {weekday}
          </Text>
        ))}
        {leadingBlanks.map((key) => (
          <div key={key} />
        ))}
        {days.map((key) => {
          const inWindow = isInMeetingWindow(key, timeZone, now);
          return (
            <Button
              key={key}
              size="sm"
              variant={key === selectedDate ? "filled" : inWindow ? "light" : "subtle"}
              color={inWindow ? undefined : "gray"}
              disabled={!inWindow}
              onClick={() => onSelect(key)}
            >
              {parseDateKey(key).day}
            </Button>
          );
        })}
      </SimpleGrid>
    </Stack>
  );
}
