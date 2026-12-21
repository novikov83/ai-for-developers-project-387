import { useEffect, useState } from "react";
import { Alert, Badge, Container, Group, Loader, Stack, Text, Title } from "@mantine/core";
import { GuestScheduleScreen } from "./GuestScheduleScreen";
import { MeetingTypeList, useMeetingTypes } from "./MeetingTypes";
import { OwnerPage } from "./OwnerPage";

type BackendStatus = "checking" | "ok" | "error";

function readTypeFromUrl() {
  return new URLSearchParams(window.location.search).get("type");
}

export function App() {
  if (window.location.pathname === "/owner") {
    return <OwnerPage />;
  }

  return <GuestPage />;
}

function GuestPage() {
  const [status, setStatus] = useState<BackendStatus>("checking");
  const [selectedId, setSelectedId] = useState(readTypeFromUrl);
  const meetingTypes = useMeetingTypes();

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/health", { signal: controller.signal })
      .then((response) => {
        setStatus(response.ok ? "ok" : "error");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus("error");
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const handlePopState = () => setSelectedId(readTypeFromUrl());

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const selectType = (id: string) => {
    window.history.pushState(null, "", `?type=${encodeURIComponent(id)}`);
    setSelectedId(id);
  };

  const selectedType =
    meetingTypes.state.status === "ok" && selectedId !== null
      ? meetingTypes.state.types.find((type) => type.id === selectedId)
      : undefined;

  const isUnknownType =
    meetingTypes.state.status === "ok" && selectedId !== null && selectedType === undefined;

  useEffect(() => {
    if (isUnknownType) {
      window.history.replaceState(null, "", "/");
    }
  }, [isUnknownType]);

  if (selectedType) {
    return (
      <Container size="xl" py="xl">
        <GuestScheduleScreen key={selectedType.id} type={selectedType} />
      </Container>
    );
  }

  return (
    <Container size="sm" py="xl">
      <Stack gap="md">
        <Title order={1}>Календарь звонков</Title>
        <Text c="dimmed">Сервис записи на встречи</Text>
        <Group gap="xs">
          <Text>Бэкенд:</Text>
          {status === "checking" && <Loader size="sm" />}
          {status === "ok" && <Badge color="green">доступен</Badge>}
          {status === "error" && <Badge color="red">недоступен</Badge>}
        </Group>
        {status === "error" && (
          <Alert color="red" title="Нет связи с бэкендом">
            Запустите бэкенд: mise run dev
          </Alert>
        )}
        <MeetingTypeList
          state={meetingTypes.state}
          onRetry={meetingTypes.retry}
          onSelect={selectType}
        />
      </Stack>
    </Container>
  );
}
