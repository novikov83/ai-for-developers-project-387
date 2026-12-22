import { expect, test, type Page } from "@playwright/test";

const MEETING_TYPE = "Короткая встреча";
const GUEST_NAME = "Тестовый Гость";
const GUEST_EMAIL = "guest@example.com";
const MEETING_TOPIC = "Обсудить контракт";
const GUEST_PHONE_INPUT = "+7 (999) 123-45-67";
const GUEST_PHONE = "+79991234567";

async function bookFirstFreeSlot(page: Page) {
  const freeSlot = page.locator("button[aria-pressed]:not([disabled])").first();
  const emptyDay = page.getByText("На этот день слотов нет");

  for (let month = 0; month < 2; month++) {
    const days = page.locator("button:not([disabled])").filter({ hasText: /^\d{1,2}$/ });
    const count = await days.count();

    for (let index = 0; index < count; index++) {
      await days.nth(index).click();
      await expect(freeSlot.or(emptyDay)).toBeVisible();

      if (await freeSlot.isVisible()) {
        await freeSlot.click();
        return;
      }
    }

    await page.getByRole("button", { name: "Следующий месяц" }).click();
  }

  throw new Error("Нет свободного слота в ближайшие 14 дней");
}

test("гость записывается на встречу, владелец видит её в списке", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: MEETING_TYPE }).click();

  await expect(page.getByRole("heading", { name: MEETING_TYPE, level: 1 })).toBeVisible();
  await bookFirstFreeSlot(page);

  await page.getByRole("button", { name: "Подтвердить" }).click();
  const dialog = page.getByRole("dialog", { name: "Подтверждение записи" });
  await dialog.getByLabel("Имя").fill(GUEST_NAME);
  await dialog.getByLabel("Email").fill(GUEST_EMAIL);
  await dialog.getByLabel("Телефон").fill(GUEST_PHONE_INPUT);
  await dialog.getByLabel("Тема встречи").fill(MEETING_TOPIC);
  await dialog.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByRole("heading", { name: "Встреча записана" })).toBeVisible();
  await expect(page.getByText(MEETING_TYPE, { exact: true })).toBeVisible();
  await expect(page.getByText(GUEST_NAME, { exact: true })).toBeVisible();
  await expect(page.getByText(GUEST_EMAIL, { exact: true })).toBeVisible();
  await expect(page.getByText(GUEST_PHONE, { exact: true })).toBeVisible();
  await expect(page.getByText(MEETING_TOPIC, { exact: true })).toBeVisible();

  await page.goto("/owner");

  const meetings = page.getByTestId("owner-meeting");
  await expect(meetings).toHaveCount(1);
  await expect(meetings).toContainText(MEETING_TYPE);
  await expect(meetings).toContainText(MEETING_TOPIC);
  await expect(meetings).toContainText(`${GUEST_NAME}, ${GUEST_EMAIL}`);
});

test("подсказка о международном формате телефона видна рядом с полем «Телефон»", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: MEETING_TYPE }).click();

  await expect(page.getByRole("heading", { name: MEETING_TYPE, level: 1 })).toBeVisible();
  await bookFirstFreeSlot(page);

  await page.getByRole("button", { name: "Подтвердить" }).click();
  const dialog = page.getByRole("dialog", { name: "Подтверждение записи" });
  await expect(dialog.getByLabel("Телефон")).toBeVisible();
  await expect(
    dialog.getByText("в международном формате, например +7 999 123-45-67"),
  ).toBeVisible();
});

test("гость записывается без телефона: на экране подтверждения «без телефона»", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: MEETING_TYPE }).click();

  await expect(page.getByRole("heading", { name: MEETING_TYPE, level: 1 })).toBeVisible();
  await bookFirstFreeSlot(page);

  await page.getByRole("button", { name: "Подтвердить" }).click();
  const dialog = page.getByRole("dialog", { name: "Подтверждение записи" });
  await dialog.getByLabel("Имя").fill(GUEST_NAME);
  await dialog.getByLabel("Email").fill(GUEST_EMAIL);
  await dialog.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByRole("heading", { name: "Встреча записана" })).toBeVisible();
  await expect(page.getByText("без телефона", { exact: true })).toBeVisible();
});

test("некорректный телефон показывает ошибку в форме и не отправляет запись", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: MEETING_TYPE }).click();

  await expect(page.getByRole("heading", { name: MEETING_TYPE, level: 1 })).toBeVisible();
  await bookFirstFreeSlot(page);

  await page.getByRole("button", { name: "Подтвердить" }).click();
  const dialog = page.getByRole("dialog", { name: "Подтверждение записи" });
  await dialog.getByLabel("Имя").fill(GUEST_NAME);
  await dialog.getByLabel("Email").fill(GUEST_EMAIL);
  await dialog.getByLabel("Телефон").fill("89991234567");
  await dialog.getByRole("button", { name: "Записаться" }).click();

  await expect(dialog.getByText("Некорректный телефон")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Встреча записана" })).toHaveCount(0);
});
