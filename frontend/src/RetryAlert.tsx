import type { ReactNode } from "react";
import { Alert, Button, Group, Stack } from "@mantine/core";

type RetryAlertProps = {
  title: string;
  onRetry: () => void;
  children?: ReactNode;
};

export function RetryAlert({ title, onRetry, children }: RetryAlertProps) {
  return (
    <Alert color="red" title={title}>
      <Stack gap="sm">
        {children}
        <Group>
          <Button variant="light" color="red" onClick={onRetry}>
            Повторить
          </Button>
        </Group>
      </Stack>
    </Alert>
  );
}
