import { expect, test } from "@playwright/test";

for (const width of [390, 1280]) {
  test(`correction queue separates commitments and shows the accountant’s note at ${width}px`, async ({ page }) => {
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
    await button("Review accountant’s note").click();
    const note = page.getByRole("region", { name: "Accountant’s note" });
    await expect(note).toContainText("As received · A3 · $28,000 committed · $7,000 over acceptance");
    await expect(note).toContainText("Preview · $22,000 committed · $1,000 over acceptance");
    await expect(note).toContainText("Sam Reed · D-043 still reserves $4,000");
    await expect(note).toContainText("Removed in preview · D-042");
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
    await button("Review accountant’s note").click();
    await expect(note).toContainText("$600 posted · $1,000 pending · $15,400 net");
    await expect(note).toContainText("CN-8 · $600 · P-8");
    await expect(note).toContainText("CN-9 · $1,000 · awaiting posting");
    await expect(page.locator("a[download]")).toHaveCount(0);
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
