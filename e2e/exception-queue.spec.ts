import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`correction queue separates commitments and exports a reversible review at ${width}px`, async ({ page }) => {
    const writes: string[] = [];
    page.on("request", request => {
      if (request.method() !== "GET" || new URL(request.url()).pathname.startsWith("/api/")) writes.push(request.url());
    });
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/case/queue");
    const status = page.locator(".bq-result");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const opening = page.locator('[data-case-opening="psa"]');
    await expect(opening).toContainText("project accountant");
    await expect(opening).toContainText("50% to 35%");
    await expect(button("Prior · A2 · 50%")).toBeInViewport({ ratio: 1 });
    await expect(status).toContainText("$7,000 over acceptance");
    await button("Prior · A2 · 50%").press("Enter");
    await expect(status).toContainText("$2,000 available");
    await button("Latest · A3 · 35%").click();
    await button("Void D-042").click();
    await expect(status).toContainText("$1,000 over acceptance");
    await expect(status).toContainText("D-043 (Sam Reed)");
    const [download] = await Promise.all([
      page.waitForEvent("download"), page.getByRole("link", { name: /Download review/ }).click(),
    ]);
    const data = JSON.parse(await readFile(await download.path(), "utf8"));
    expect(data.asReceived.overcommittedCents).toBe(700000);
    expect(data.preview.overcommittedCents).toBe(100000);
    expect(data.preview.affectedDrafts).toEqual(["D-043"]);
    expect(data.simulatedVoids).toEqual(["D-042"]);
    await button("Void D-043").click();
    await expect(status).toContainText("$3,000 available");
    await button("Reset case").click();
    await expect(status).toContainText("$7,000 over acceptance");
    for (const [id, text] of [["RD-07", "issued invoice"], ["LS-22", "newer sign-off"]]) {
      await page.getByRole("link", { name: new RegExp(id) }).click();
      await expect(page).toHaveURL(new RegExp("order=" + id));
      await expect(opening).toContainText(id === "RD-07" ? "route planning client" : "launch client");
      await expect(status).toContainText(text);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await page.getByRole("link", { name: /RD-07/ }).click();
    await expect(page.locator(".rp-desk")).toBeVisible();
    await expect(page.locator('a[href="/case"]')).toHaveCount(0);
    await button("Pending $1,600").press("Enter");
    await expect(status).toContainText("$1,600 over acceptance");
    await expect(status).toContainText("pending");
    await button("Posted $600").click();
    await expect(status).toContainText("$1,000 over acceptance");
    await expect(page.getByRole("region", { name: "Credit evidence" })).toContainText("P-8");
    const [creditFile] = await Promise.all([
      page.waitForEvent("download"), page.getByRole("link", { name: "Download register" }).click(),
    ]);
    const snapshot = JSON.parse(await readFile(await creditFile.path(), "utf8"));
    expect(snapshot.orders[0].credits.map((c: { status: string }) => c.status)).toEqual(["posted", "pending"]);
    await button("Posted $1,600").click();
    await expect(status).toContainText("Fully committed");
    await button("Reset case").click();
    await expect(status).toContainText("$1,600 over acceptance");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(writes).toEqual([]);
    await page.getByRole("link", { name: "Back to plan" }).click();
    await expect(page).toHaveURL(/\/case\/plan$/);
    await page.goto("/case");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Should Finance hold D-042?");
    await page.getByRole("link", { name: "Back to Friday close" }).click();
    await expect(page).toHaveURL(/\/case\/plan$/);
  });
}
