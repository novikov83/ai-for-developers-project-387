import { useEffect, useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Card,
  Container,
  Group,
  Loader,
  NumberInput,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from "@mantine/core";
import { apiRequest, errorMessage, isConflict } from "./api";
import type { MeetingType } from "./MeetingTypes";
import { RetryAlert } from "./RetryAlert";
import { MOSCOW_TIME_ZONE, formatDateTime } from "./zonedTime";

type Settings = { displayName: string };

type OwnerMeeting = {
  id: string;
  start: string;
  end: string;
  typeId: string;
  typeName: string;
  guestName: string;
  guestEmail: string;
  phone: string | null;
  topic: string | null;
};

type MeetingTypeForm = {
  name: string;
  description: string;
  duration: number | string;
};

type TypeConflict = { typeId: string; message: string };

const emptyForm: MeetingTypeForm = { name: "", description: "", duration: 30 };

export function OwnerPage() {
  return (
    <Container size="md" py="xl">
      <Stack gap="xl">
        <Title order={1}>Владелец календаря</Title>
        <DisplayNameSection />
        <MeetingTypesSection />
        <UpcomingMeetingsSection />
      </Stack>
    </Container>
  );
}

function UpcomingMeetingsSection() {
  const [meetings, setMeetings] = useState<OwnerMeeting[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<OwnerMeeting[]>("GET", "/owner/meetings")
      .then((list) => setMeetings(list))
      .catch((caught: unknown) => setError(errorMessage(caught)));
  }, []);

  return (
    <Stack gap="md">
      <Title order={2}>Предстоящие встречи</Title>
      {error && (
        <Alert color="red" title="Не удалось загрузить встречи">
          {error}
        </Alert>
      )}
      {meetings === null && !error && <Loader size="sm" />}
      {meetings?.length === 0 && <Text c="dimmed">Предстоящих встреч нет</Text>}
      {meetings?.map((meeting) => (
        <Card key={meeting.id} withBorder data-testid="owner-meeting">
          <Stack gap="xs">
            <Text fw={600}>
              {formatDateTime(Date.parse(meeting.start), MOSCOW_TIME_ZONE)} (Москва)
            </Text>
            <Text size="sm">{meeting.typeName}</Text>
            <Text size="sm">{meeting.topic ?? "без темы"}</Text>
            <Text size="sm">{meeting.phone ?? "без телефона"}</Text>
            <Text size="sm">
              {meeting.guestName}, {meeting.guestEmail}
            </Text>
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}

function DisplayNameSection() {
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiRequest<Settings>("GET", "/owner/settings")
      .then((settings) => setDisplayName(settings.displayName))
      .catch((caught: unknown) => setError(errorMessage(caught)));
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (displayName === null) {
      return;
    }

    setSaved(false);
    try {
      const settings = await apiRequest<Settings>("PUT", "/owner/settings", { displayName });
      setDisplayName(settings.displayName);
      setError(null);
      setSaved(true);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <Card withBorder>
      <Stack gap="sm">
        <Title order={2}>Отображаемое имя</Title>
        {error && (
          <Alert color="red" title="Ошибка">
            {error}
          </Alert>
        )}
        {displayName === null && !error && <Loader size="sm" />}
        {displayName !== null && (
          <form onSubmit={save}>
            <Stack gap="sm">
              <TextInput
                label="Имя, которое видит гость"
                value={displayName}
                onChange={(event) => {
                  setSaved(false);
                  setDisplayName(event.currentTarget.value);
                }}
              />
              {saved && (
                <Text size="sm" c="teal">
                  Имя сохранено
                </Text>
              )}
              <Group>
                <Button type="submit">Сохранить</Button>
              </Group>
            </Stack>
          </form>
        )}
      </Stack>
    </Card>
  );
}

function MeetingTypesSection() {
  const [types, setTypes] = useState<MeetingType[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [typeConflict, setTypeConflict] = useState<TypeConflict | null>(null);
  const [editing, setEditing] = useState<MeetingType | null>(null);
  const [form, setForm] = useState<MeetingTypeForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    apiRequest<MeetingType[]>("GET", "/owner/meeting-types")
      .then((list) => {
        setTypes(list);
        setLoadError(null);
      })
      .catch((caught: unknown) => setLoadError(errorMessage(caught)));
  }, [reloadKey]);

  const startEdit = (type: MeetingType) => {
    setEditing(type);
    setForm({ name: type.name, description: type.description, duration: type.duration });
    setFormError(null);
  };

  const cancelEdit = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
  };

  const remove = async (type: MeetingType) => {
    setActionError(null);
    setTypeConflict(null);
    try {
      await apiRequest("DELETE", `/owner/meeting-types/${type.id}`);
      if (editing?.id === type.id) {
        cancelEdit();
      }
      reload();
    } catch (caught) {
      if (isConflict(caught)) {
        setTypeConflict({ typeId: type.id, message: errorMessage(caught) });
      } else {
        setActionError(errorMessage(caught));
      }
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const payload = {
      name: form.name,
      description: form.description,
      duration: Number(form.duration),
    };

    setTypeConflict(null);
    try {
      if (editing) {
        await apiRequest("PATCH", `/owner/meeting-types/${editing.id}`, payload);
      } else {
        await apiRequest("POST", "/owner/meeting-types", payload);
      }
      cancelEdit();
      reload();
    } catch (caught) {
      if (editing && isConflict(caught)) {
        setFormError(null);
        setTypeConflict({ typeId: editing.id, message: errorMessage(caught) });
      } else {
        setFormError(errorMessage(caught));
      }
    }
  };

  return (
    <Stack gap="md">
      <Title order={2}>Типы встреч</Title>
      {loadError && (
        <RetryAlert title="Не удалось загрузить типы встреч" onRetry={reload}>
          {loadError}
        </RetryAlert>
      )}
      {actionError && (
        <Alert color="red" title="Не удалось выполнить действие">
          {actionError}
        </Alert>
      )}
      {types === null && !loadError && <Loader size="sm" />}
      {types?.map((type) => (
        <Card key={type.id} withBorder>
          <Stack gap="xs">
            <Text fw={600}>{type.name}</Text>
            <Text size="sm" c="dimmed">
              {type.description}
            </Text>
            <Text size="sm">{type.duration} мин</Text>
            {typeConflict?.typeId === type.id && (
              <Alert color="red" title="Тип нельзя изменить или удалить">
                {typeConflict.message}
              </Alert>
            )}
            <Group>
              <Button variant="light" onClick={() => startEdit(type)}>
                Изменить
              </Button>
              <Button variant="light" color="red" onClick={() => remove(type)}>
                Удалить
              </Button>
            </Group>
          </Stack>
        </Card>
      ))}
      <Card withBorder>
        <form onSubmit={submit}>
          <Stack gap="sm">
            <Title order={3}>{editing ? "Редактирование типа" : "Новый тип встречи"}</Title>
            {formError && (
              <Alert color="red" title="Не удалось сохранить тип">
                {formError}
              </Alert>
            )}
            <TextInput
              label="Название"
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.currentTarget.value })}
            />
            <Textarea
              label="Описание"
              required
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.currentTarget.value })}
            />
            <NumberInput
              label="Длительность, минут"
              description="Целое число от 15 до 480"
              min={15}
              max={480}
              allowDecimal={false}
              value={form.duration}
              onChange={(value) => setForm({ ...form, duration: value })}
            />
            <Group>
              <Button type="submit">{editing ? "Сохранить" : "Добавить"}</Button>
              {editing && (
                <Button variant="default" onClick={cancelEdit}>
                  Отмена
                </Button>
              )}
            </Group>
          </Stack>
        </form>
      </Card>
    </Stack>
  );
}
