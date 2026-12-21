import { useEffect, useState } from "react";
import { Card, Loader, Stack, Text } from "@mantine/core";
import { RetryAlert } from "./RetryAlert";

export type MeetingType = {
  id: string;
  name: string;
  description: string;
  duration: number;
};

export type MeetingTypesState =
  | { status: "loading" }
  | { status: "ok"; types: MeetingType[] }
  | { status: "error" };

export function useMeetingTypes() {
  const [state, setState] = useState<MeetingTypesState>({ status: "loading" });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/guest/meeting-types", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json() as Promise<MeetingType[]>;
      })
      .then((types) => setState({ status: "ok", types }))
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ status: "error" });
        }
      });

    return () => controller.abort();
  }, [retryCount]);

  const retry = () => {
    setState({ status: "loading" });
    setRetryCount((value) => value + 1);
  };

  return { state, retry };
}

type MeetingTypeListProps = {
  state: MeetingTypesState;
  onRetry: () => void;
  onSelect: (id: string) => void;
};

export function MeetingTypeList({ state, onRetry, onSelect }: MeetingTypeListProps) {
  if (state.status === "loading") {
    return <Loader size="sm" />;
  }

  if (state.status === "error") {
    return <RetryAlert title="Не удалось загрузить типы встреч" onRetry={onRetry} />;
  }

  if (state.types.length === 0) {
    return <Text c="dimmed">Типы встреч пока не настроены</Text>;
  }

  return (
    <Stack gap="sm">
      {state.types.map((type) => (
        <Card
          key={type.id}
          component="button"
          type="button"
          withBorder
          onClick={() => onSelect(type.id)}
        >
          <Text fw={600}>{type.name}</Text>
          <Text size="sm" c="dimmed">
            {type.description}
          </Text>
          <Text size="sm">{type.duration} мин</Text>
        </Card>
      ))}
    </Stack>
  );
}
