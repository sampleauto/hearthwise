import { expect, test } from "@playwright/test";

test("add a task from a template, mark it done, and see the next due date", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Your data never leaves your device.").first()).toBeVisible();

  // Pick a starter template.
  await page.getByRole("button", { name: "Choose starter tasks" }).click();
  const picker = page.getByRole("dialog", { name: "Starter tasks" });
  await picker.getByRole("checkbox", { name: /Test smoke detectors/ }).check();
  await picker.getByRole("button", { name: "Add 1 task" }).click();

  const row = page.getByTestId("task-row").filter({ hasText: "Test smoke detectors" });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Monthly");

  // Mark it done on Jan 31 of a leap year: one month later is Feb 29.
  await row.getByRole("button", { name: "Mark Test smoke detectors done" }).click();
  const dialog = page.getByRole("dialog", { name: /Mark .*Test smoke detectors.* done/ });
  await dialog.getByLabel("Done on").fill("2024-01-31");
  await dialog.getByLabel("Cost (optional)").fill("12.50");
  await expect(dialog.getByTestId("next-due-preview").locator("time")).toHaveAttribute(
    "datetime",
    "2024-02-29",
  );
  await dialog.getByRole("button", { name: "Log completion" }).click();
  await expect(dialog).toBeHidden();

  await expect(row.getByTestId("due-date")).toHaveAttribute("datetime", "2024-02-29");
  await expect(row).toContainText("Last done");

  // The completion is in the task's history and survives a reload.
  await page.reload();
  await page.getByRole("button", { name: "Test smoke detectors", exact: true }).click();
  const detail = page.getByRole("dialog", { name: "Test smoke detectors" });
  await expect(detail.locator('.history time[datetime="2024-01-31"]')).toBeVisible();
  await expect(detail).toContainText("12.50");
});

test("forecast shows expected spend and a shopping list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "or explore with sample data" }).click();
  await page.getByRole("link", { name: "Forecast" }).click();

  await expect(page.getByRole("heading", { name: "What's coming up" })).toBeVisible();
  await expect(page.getByTestId("forecast-total")).not.toContainText(/^0\.00/);
  const list = page.getByTestId("supply-list");
  await expect(list).toContainText("16x25x1 MERV 11 filter");
  await expect(list).toContainText("LT1000P water filter");

  // A shorter range needs fewer furnace filters.
  const filter = list.locator(".supply-item").filter({ hasText: "16x25x1" });
  await expect(filter.locator(".supply-qty")).toHaveText("×4");
  await page.getByRole("button", { name: "3 months" }).click();
  await expect(filter.locator(".supply-qty")).toHaveText("×1");
});
