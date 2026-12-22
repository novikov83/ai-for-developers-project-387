import { expect, test, type Page } from "@playwright/test";

const MEETING_TYPE = "Короткая встреча";
const GUEST_EMAIL = "phone-guest@example.com";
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

async function bookMeeting(page: Page, guestName: string, phone: string | null) {
  await page.goto("/");
  await page.getByRole("button", { name: MEETING_TYPE }).click();

  await expect(page.getByRole("heading", { name: MEETING_TYPE, level: 1 })).toBeVisible();
  await bookFirstFreeSlot(page);

  await page.getByRole("button", { name: "Подтвердить" }).click();
  const dialog = page.getByRole("dialog", { name: "Подтверждение записи" });
  await dialog.getByLabel("Имя").fill(guestName);
  await dialog.getByLabel("Email").fill(GUEST_EMAIL);
  if (phone !== null) {
    await dialog.getByLabel("Телефон").fill(phone);
  }
  await dialog.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByRole("heading", { name: "Встреча записана" })).toBeVisible();
}

function ownerMeeting(page: Page, guestName: string) {
  return page.getByTestId("owner-meeting").filter({ hasText: guestName });
}

test("владелец видит телефон гостя в списке предстоящих встреч рядом с темой", async ({ page }) => {
  const guestName = "Гость с телефоном";
  await bookMeeting(page, guestName, GUEST_PHONE_INPUT);

  await page.goto("/owner");

  const meeting = ownerMeeting(page, guestName);
  await expect(meeting).toHaveCount(1);
  await expect(meeting.getByText(GUEST_PHONE, { exact: true })).toBeVisible();
  await expect(meeting).not.toContainText("без телефона");
});

test("владелец видит «без телефона» для встречи без телефона", async ({ page }) => {
  const guestName = "Гость без телефона";
  await bookMeeting(page, guestName, null);

  await page.goto("/owner");

  const meeting = ownerMeeting(page, guestName);
  await expect(meeting).toHaveCount(1);
  await expect(meeting.getByText("без телефона", { exact: true })).toBeVisible();
});
