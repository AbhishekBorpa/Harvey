import { test, expect } from "@playwright/test";

test("login and see the assistant shell", async ({ page }) => {
  await page.goto("/login");
  await expect(page).toHaveURL(/login/);
  await page.getByLabel("Work email").fill("demo@firm.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/assistant/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Assistant" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Recents" })).toBeVisible();
});

test("login and open vault", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Work email").fill("demo@firm.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/assistant/, { timeout: 30_000 });
  await page.goto("/vault");
  await expect(page.getByRole("heading", { name: "Vault" })).toBeVisible();
});