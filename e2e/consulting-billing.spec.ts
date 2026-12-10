import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

async function note(page: Page) {
  const [file] = await Promise.all([
    page.waitForEvent("download"), page.getByRole("link", { name: "Download billing exception" }).click(),
  ]);
  return readFile(await file.path(), "utf8");
}

for (const width of [390, 1280]) {
  test(`Friday correction produces an evidence-backed billing exception at ${width}px`, async ({ page }) => {
    const writes: string[] = [];
    page.on("request", r => { if (r.method() !== "GET" || new URL(r.url()).pathname.startsWith("/api/")) writes.push(r.url()); });
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/case");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Should Finance hold D-042?");
    await expect(page.getByLabel("Client acceptance record")).toHaveValue("35");
    await page.getByRole("link", { name: "Review the corrected file" }).press("Enter");
    await expect(page.getByRole("link", { name: "Download billing exception" })).toHaveCount(0);
    await page.getByRole("button", { name: "Hold for review" }).press("Enter");
    const hold = await note(page);
    expect(hold).toMatch(/Synthetic billing exception · WD-14 · Draft D-042/);
    expect(hold).toContain("35% · $21,000 accepted");
    expect(hold).toContain("$18,000 issued; $6,000 reserved");
    expect(hold).toContain("$3,000 over accepted value");
    expect(hold).toContain("Project accountant");
    await page.getByRole("button", { name: "Void draft" }).click();
    const voided = await note(page);
    expect(voided).toContain("$18,000 issued; $0 reserved");
    expect(voided).toContain("$3,000 available for a new draft");
    expect(voided).toContain("does not reverse an issued invoice or establish payment");
    await page.getByRole("button", { name: "Issue draft" }).click();
    expect(await note(page)).toContain("Example to avoid");
    await page.getByLabel("Client acceptance record").selectOption("40");
    await expect(page.getByRole("link", { name: "Download billing exception" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByLabel("Client acceptance record")).toHaveValue("40");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(writes).toEqual([]);
  });
}
