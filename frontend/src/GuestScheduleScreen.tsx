import { useEffect, useState } from "react";
import { Button, Card, Group, Loader, Select, Stack, Text, Title } from "@mantine/core";
import { apiRequest } from "./api";
import { GuestMeetingConfirmation } from "./GuestMeetingConfirmation";
import { GuestMeetingModal, type GuestMeeting } from "./GuestMeetingModal";
import { GuestCalendar } from "./GuestCalendar";
import { GuestSlots, type Slot } from "./GuestSlots";
import type { MeetingType } from "./MeetingTypes";
import { RetryAlert } from "./RetryAlert";
import { BROWSER_TIME_ZONE, listTimeZones, type DateKey } from "./zonedTime";

const TIME_ZONES = listTimeZones();

type OwnerState =
  | { status: "loading" }
  | { status: "ok"; displayName: string }
  | { status: "error" };

function useOwnerName() {
  const [state, setState] = useState<OwnerState>({ status: "loading" });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let ignore = false;

    apiRequest<{ displayName: string }>("GET", "/guest/owner")
      .then((owner) => {
        if (!ignore) {
          setState({ status: "ok", displayName: owner.displayName });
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
  }, [retryCount]);

  const retry = () => {
    setState({ status: "loading" });
    setRetryCount((value) => value + 1);
  };

  return { state, retry };
}

type GuestScheduleScreenProps = {
  type: MeetingType;
};

export function GuestScheduleScreen({ type }: GuestScheduleScreenProps) {
  const owner = useOwnerName();
  const [timeZone, setTimeZone] = useState(BROWSER_TIME_ZONE);
  const [selectedDate, setSelectedDate] = useState<DateKey | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [meetingSlot, setMeetingSlot] = useState<Slot | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [meeting, setMeeting] = useState<GuestMeeting | null>(null);

  if (meeting !== null) {
    return <GuestMeetingConfirmation meeting={meeting} timeZone={timeZone} />;
  }

  const selectDate = (date: DateKey) => {
    setSelectedDate(date);
    setSelectedSlot(null);
  };

  const handleConflict = () => {
    setSelectedSlot(null);
    setReloadKey((value) => value + 1);
  };

  return (
    <>
      <Group align="flex-start" gap="lg" wrap="wrap">
        <Card withBorder w={280}>
          <Stack gap="sm">
            <Title order={1}>{type.name}</Title>
            <Text c="dimmed">{type.description}</Text>
            <Text size="sm">{type.duration} мин</Text>
            <OwnerSection state={owner.state} onRetry={owner.retry} />
            <Select
              label="Часовой пояс"
              data={TIME_ZONES}
              value={timeZone}
              onChange={(value) => value && setTimeZone(value)}
              allowDeselect={false}
              searchable
            />
          </Stack>
        </Card>
        <Card withBorder w={440}>
          <GuestCalendar timeZone={timeZone} selectedDate={selectedDate} onSelect={selectDate} />
        </Card>
        <Card withBorder w={280}>
          <Stack gap="sm">
            <GuestSlots
              typeId={type.id}
              date={selectedDate}
              timeZone={timeZone}
              selectedStart={selectedSlot?.start ?? null}
              reloadKey={reloadKey}
              onSelect={setSelectedSlot}
            />
            {selectedSlot !== null && (
              <Button onClick={() => setMeetingSlot(selectedSlot)}>Подтвердить</Button>
            )}
          </Stack>
        </Card>
      </Group>
      {meetingSlot !== null && (
        <GuestMeetingModal
          typeId={type.id}
          slot={meetingSlot}
          timeZone={timeZone}
          onClose={() => setMeetingSlot(null)}
          onCreated={(created) => {
            setMeeting(created);
            setMeetingSlot(null);
          }}
          onConflict={handleConflict}
        />
      )}
    </>
  );
}

type OwnerSectionProps = {
  state: OwnerState;
  onRetry: () => void;
};

function OwnerSection({ state, onRetry }: OwnerSectionProps) {
  if (state.status === "loading") {
    return <Loader size="sm" />;
  }

  if (state.status === "error") {
    return <RetryAlert title="Не удалось загрузить имя владельца" onRetry={onRetry} />;
  }

  return (
    <Stack gap={4}>
      <Text size="sm" c="dimmed">
        Владелец
      </Text>
      <Text fw={500}>{state.displayName}</Text>
    </Stack>
  );
}
