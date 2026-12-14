import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, expect } from "@playwright/test";

async function checkDemo() {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const site = pathToFileURL(resolve("out/index.html")).href;
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      const problems: string[] = [];
      page.on("pageerror", error => problems.push(error.message));
      const link = (name: string | RegExp) => page.getByRole("link", { name });
      const button = (name: string) => page.getByRole("button", { name });
      const status = page.getByRole("status");
      await page.goto(site);
      await button("Split $3,000").click();
      await link("Inspect the register").click();
      await expect(link(/WD-14/)).toHaveAttribute("aria-current", "page");
      await expect(status).toContainText("$7,000 over acceptance");
      await button("Void D-042").click();
      await expect(status).toContainText("$1,000 over acceptance");
      await link(/RD-07/).click();
      await button("Posted $600").click();
      await expect(status).toContainText("$1,000 over acceptance");
      await expect(page.locator('a[href*="friday.html"]')).toHaveCount(0);
      await link(/LS-22/).click();
      await expect(status).toContainText("newer sign-off");
      await link("Back to plan").click();
      await expect(status).toContainText("Exact fit");

      await page.goto(site + "?order=RD-07");
      await expect(link(/RD-07/)).toHaveAttribute("aria-current", "page");
      await button("Pending $1,600").click();
      await expect(status).toContainText("$1,600 over acceptance");
      await button("Posted $1,600").click();
      await expect(status).toContainText("Fully committed");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await link("Back to plan").click();
      await expect(status).toContainText("$7,000 over");

      await page.goto(site + "?progress=50&treatment=issue&trial=voided#technical/selected");
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Trace the billing decision");
      await link("Back to Friday close").click();
      await expect(status).toContainText("$7,000 over");
      assert.deepEqual(problems, []);
      await page.close();
      console.log("Friday close and technical return passed at " + width + "px");
    }
  } finally {
    await browser.close();
  }
}

checkDemo().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
