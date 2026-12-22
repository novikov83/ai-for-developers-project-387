import { useState, type FormEvent } from "react";
import { Alert, Button, Group, Modal, Stack, Text, TextInput } from "@mantine/core";
import { apiRequest, errorMessage, isConflict } from "./api";
import type { Slot } from "./GuestSlots";
import { formatDateTime, formatTime } from "./zonedTime";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_SEPARATORS = /[\s().-]/g;
const PHONE = /^\+\d{7,15}$/;
const TOPIC_MAX_LENGTH = 100;

export type GuestMeeting = {
  id: string;
  start: string;
  end: string;
  typeName: string;
  duration: number;
  ownerDisplayName: string;
  guestName: string;
  guestEmail: string;
  phone: string | null;
  topic: string | null;
};

type FormErrors = {
  name?: string;
  email?: string;
  phone?: string;
  topic?: string;
};

function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  return trimmed === "" || PHONE.test(trimmed.replace(PHONE_SEPARATORS, ""));
}

type FormFields = {
  name: string;
  email: string;
  phone: string;
  topic: string;
};

function validate({ name, email, phone, topic }: FormFields): FormErrors {
  const errors: FormErrors = {};
  if (name.trim() === "") {
    errors.name = "Введите имя";
  }
  if (email.trim() === "") {
    errors.email = "Введите email";
  } else if (!EMAIL.test(email.trim())) {
    errors.email = "Некорректный email";
  }
  if (!isValidPhone(phone)) {
    errors.phone = "Некорректный телефон: укажите номер с «+», например +7 999 123-45-67";
  }
  if (Array.from(topic.trim()).length > TOPIC_MAX_LENGTH) {
    errors.topic = `Не длиннее ${TOPIC_MAX_LENGTH} символов`;
  }
  return errors;
}

type GuestMeetingModalProps = {
  typeId: string;
  slot: Slot;
  timeZone: string;
  onClose: () => void;
  onCreated: (meeting: GuestMeeting) => void;
  onConflict: () => void;
};

export function GuestMeetingModal({
  typeId,
  slot,
  timeZone,
  onClose,
  onCreated,
  onConflict,
}: GuestMeetingModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate({ name, email, phone, topic });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const meeting = await apiRequest<GuestMeeting>("POST", "/guest/meetings", {
        typeId,
        start: slot.start,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        topic: topic.trim(),
      });
      onCreated(meeting);
    } catch (error) {
      if (isConflict(error)) {
        setConflict(true);
        onConflict();
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const start = Date.parse(slot.start);
  const end = Date.parse(slot.end);

  return (
    <Modal opened onClose={onClose} title="Подтверждение записи" centered>
      <form noValidate onSubmit={submit}>
        <Stack gap="sm">
          <Text size="sm">
            {formatDateTime(start, timeZone)} – {formatTime(end, timeZone)}
          </Text>
          {conflict && (
            <Alert color="red" title="Слот занят">
              Этот слот уже заняли. Закройте окно и выберите другое время.
            </Alert>
          )}
          {formError !== null && (
            <Alert color="red" title="Не удалось записаться">
              {formError}
            </Alert>
          )}
          <TextInput
            label="Имя"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            error={errors.name}
            disabled={conflict}
            required
          />
          <TextInput
            label="Email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            error={errors.email}
            disabled={conflict}
            required
          />
          <TextInput
            label="Телефон"
            description="Необязательно, в международном формате, например +7 999 123-45-67"
            value={phone}
            onChange={(event) => setPhone(event.currentTarget.value)}
            error={errors.phone}
            disabled={conflict}
          />
          <TextInput
            label="Тема встречи"
            description={`Необязательно, до ${TOPIC_MAX_LENGTH} символов`}
            value={topic}
            onChange={(event) => setTopic(event.currentTarget.value)}
            error={errors.topic}
            disabled={conflict}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose} disabled={submitting}>
              Отмена
            </Button>
            <Button type="submit" loading={submitting} disabled={conflict}>
              Записаться
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
