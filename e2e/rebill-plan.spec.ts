import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`reconcile competing requests and hand off a proposal at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page).toHaveURL(/\/case\/plan$/);
    const status = page.locator(".rp-ledger").getByRole("status");
    const memo = page.getByRole("link", { name: /Download Finance memo/ });
    await expect(status).toContainText("$7,000 over");
    await expect(memo).toHaveCount(0);
    await page.getByRole("button", { name: "Defer all" }).press("Enter");
    await expect(status).toContainText("$3,000 unused");
    await page.getByRole("button", { name: "Split $3,000" }).click();
    await expect(status).toContainText("Exact fit");
    await page.getByRole("slider", { name: "Jo Park proposal" }).press("ArrowRight");
    await expect(status).toContainText("$100 over");
    await expect(memo).toHaveCount(0);
    await page.getByRole("slider", { name: "Sam Reed proposal" }).press("ArrowLeft");
    const [file] = await Promise.all([page.waitForEvent("download"), memo.click()]);
    const summary = await readFile(await file.path(), "utf8");
    expect(summary).toContain("D-042=190000 D-043=110000");
    expect(summary).toContain("No approvals, invoices or payments have been recorded");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole("link", { name: "Inspect the register" }).click();
    await expect(page.locator(".bq-result")).toContainText("$7,000 over acceptance");
    await page.getByRole("link", { name: /RD-07/ }).click();
    await page.getByRole("button", { name: "Posted $600" }).click();
    await expect(status).toContainText("$1,000 over acceptance");
    await page.getByRole("link", { name: "Back to plan" }).click();
    await expect(status).toContainText("Exact fit");
    await expect(page.getByRole("slider", { name: "Jo Park proposal" })).toHaveValue("190000");
    await page.goto("/case/queue?order=RD-07");
    await expect(status).toContainText("$1,600 over acceptance");
  });
}
