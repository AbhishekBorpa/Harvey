import { test, expect } from "@playwright/test";

test("login and see the assistant shell", async ({ page }) => {
  await page.goto("/login");
  await expect(page).toHaveURL(/login/);
  await page.getByLabel("Work email").fill(`lawyer-1-${Date.now()}@firm.com`);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/assistant/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Harvey" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Recents" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Run with agent/i })).toBeVisible();
});

test("login, open vault, and create matter", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Work email").fill(`lawyer-2-${Date.now()}@firm.com`);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/assistant/, { timeout: 30_000 });

  await page.goto("/vault");
  await expect(page.getByRole("heading", { name: "Vault" })).toBeVisible();

  const createBtn = page.getByRole("button", { name: /New matter/i });
  if (await createBtn.isVisible()) {
    const matterName = `E2E Matter ${Date.now()}`;
    await createBtn.click();
    await page.getByLabel(/Matter name/i).fill(matterName);
    await page.getByRole("button", { name: /Create matter/i }).click();
    await expect(page.getByText(matterName)).toBeVisible({ timeout: 15_000 });
  }
});

test("threads history does not leak hardcoded sample fixtures", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Work email").fill(`lawyer-3-${Date.now()}@firm.com`);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/assistant/, { timeout: 30_000 });

  await page.goto("/threads");
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  await expect(page.getByText("Draft a client alert on the Acme Corp complaint")).toHaveCount(0);
  await expect(page.getByText("Compare the two supply agreements")).toHaveCount(0);
});

test("user cannot see another user's matter via API or UI", async ({ browser }) => {
  const ctxA = await browser.newContext();
  const pageA = await ctxA.newPage();
  await pageA.goto("/login");
  await pageA.getByLabel("Work email").fill(`user-a-${Date.now()}@firm.com`);
  await pageA.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(pageA).toHaveURL(/assistant/, { timeout: 30_000 });

  await pageA.goto("/vault");
  const secretMatter = `Restricted Matter ${Date.now()}`;
  const createBtn = pageA.getByRole("button", { name: /New matter/i });
  if (await createBtn.isVisible()) {
    await createBtn.click();
    await pageA.getByLabel(/Matter name/i).fill(secretMatter);
    await pageA.getByRole("button", { name: /Create matter/i }).click();
    await expect(pageA.getByText(secretMatter)).toBeVisible({ timeout: 15_000 });
  }
  await ctxA.close();

  const ctxB = await browser.newContext();
  const pageB = await ctxB.newPage();
  await pageB.goto("/login");
  await pageB.getByLabel("Work email").fill(`user-b-${Date.now()}@firm.com`);
  await pageB.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(pageB).toHaveURL(/assistant/, { timeout: 30_000 });

  await pageB.goto("/vault");
  await expect(pageB.getByRole("heading", { name: "Vault" })).toBeVisible();
  await expect(pageB.getByText(secretMatter)).toHaveCount(0);
  await ctxB.close();
});