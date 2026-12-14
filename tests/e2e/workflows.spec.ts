import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, user: string) {
  await page.goto("/login");
  await page.fill("#orgSlug", "demo-firm");
  await page.fill("#email", user + "@demo.com");
  await page.fill("#password", "password123");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard");
  await expect(page.getByText(/Demo Consulting Firm|demo-firm/).first()).toHaveText(/Demo Consulting Firm|demo-firm/);
  const guide = page.getByRole("region", { name: "Workflows" });
  await guide.getByText("Workflow guide and feature limits").click();
  await expect(guide.getByText("Approval changes · Read-only simulation")).toBeVisible();
  return guide;
}

test("admin can inspect a specific project's remaining approval without writing a draft", async ({ page }) => {
  const guide = await login(page, "admin");
  await expect(guide.getByText("Accounting · Connection required for posting")).toBeVisible();
  await page.getByRole("link", { name: "ERP Integration" }).click();
  await page.getByRole("link", { name: "Review draft for this project" }).click();
  await expect(page.locator("#projectId option:checked")).toContainText("ERP Integration");
  await expect(page.locator("#draft")).toContainText("Issued $24,000.00 · Open drafts $0.00");
  await page.fill("#percentComplete", "50");
  await expect(page.locator("#draft")).toContainText("Fully committed");
  await page.fill("#percentComplete", "49.99");
  await expect(page.locator("#draft")).toContainText("$4.80 over");
  await expect(page.locator("#amount")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Generate", exact: true })).toBeDisabled();
  await page.fill("#percentComplete", "50.01");
  await expect(page.locator("#draft")).toContainText("$4.80 available");
  await expect(page.getByRole("button", { name: "Generate", exact: true })).toBeEnabled();
  await page.goto("/invoices?project=unavailable");
  await expect(page.locator("#projectId")).toHaveValue("");
  await expect(page.locator("#draft button")).toHaveCount(0);
});

test("manager can reach approval queues and the contact editor", async ({ page }) => {
  const guide = await login(page, "manager");
  await expect(guide.getByRole("link", { name: /Time entries/ })).toHaveAttribute("href", "/time#approvals");
  await expect(guide.getByRole("link", { name: /Expense entries/ })).toHaveAttribute("href", "/expenses#approvals");
  await guide.getByRole("link", { name: "Clients" }).click();
  await page.getByText("Edit contact", { exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Update contact" })).toBeVisible();
  await page.goto("/invoices");
  await expect(page.locator("#draft")).toHaveCount(0);
});

test("consultant has personal links and can compare the same week on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const guide = await login(page, "consultant1");
  await expect(guide.getByRole("link", { name: /accounts and connections/ })).toHaveCount(0);
  await expect(guide.getByRole("link", { name: /Time entries/ })).toHaveCount(0);
  await guide.getByRole("link", { name: "Log time" }).click();
  await page.getByRole("link", { name: /Previous week/ }).click();
  await expect(page).toHaveURL(/\/time\?week=/);
  const week = new URL(page.url()).searchParams.get("week");
  await page.getByRole("link", { name: "Compare utilization" }).click();
  await expect(page).toHaveURL(new RegExp("/resources/utilization\\?week=" + week));
  await page.getByRole("link", { name: "View my timesheet" }).click();
  await expect(page).toHaveURL(new RegExp("/time\\?week=" + week));
  await page.goto("/clients");
  await expect(page.getByText("Edit contact", { exact: true })).toHaveCount(0);
});
