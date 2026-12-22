import { Button, Card, Stack, Text, Title } from "@mantine/core";
import type { GuestMeeting } from "./GuestMeetingModal";
import { formatDateTime, formatTime, MOSCOW_TIME_ZONE } from "./zonedTime";

type GuestMeetingConfirmationProps = {
  meeting: GuestMeeting;
  timeZone: string;
};

export function GuestMeetingConfirmation({ meeting, timeZone }: GuestMeetingConfirmationProps) {
  const start = Date.parse(meeting.start);
  const end = Date.parse(meeting.end);

  return (
    <Card withBorder w={440}>
      <Stack gap="sm">
        <Title order={1}>Встреча записана</Title>
        <Detail label="Тип встречи" value={meeting.typeName} />
        <Detail label="Длительность" value={`${meeting.duration} мин`} />
        <Detail label="Владелец" value={meeting.ownerDisplayName} />
        <Detail
          label="Дата и время"
          value={`${formatDateTime(start, timeZone)} – ${formatTime(end, timeZone)}`}
        />
        <Detail
          label="Москва"
          value={`${formatDateTime(start, MOSCOW_TIME_ZONE)} – ${formatTime(end, MOSCOW_TIME_ZONE)}`}
        />
        <Detail label="Имя" value={meeting.guestName} />
        <Detail label="Email" value={meeting.guestEmail} />
        <Detail label="Телефон" value={meeting.phone ?? "без телефона"} />
        <Detail label="Тема встречи" value={meeting.topic ?? "без темы"} />
        <Button component="a" href="/" variant="light">
          На главную
        </Button>
      </Stack>
    </Card>
  );
}

type DetailProps = {
  label: string;
  value: string;
};

function Detail({ label, value }: DetailProps) {
  return (
    <Stack gap={2}>
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text fw={500}>{value}</Text>
    </Stack>
  );
}
