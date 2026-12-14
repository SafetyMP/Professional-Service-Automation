import { strict as assert } from "node:assert";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, expect } from "@playwright/test";

async function checkDemo() {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const site = pathToFileURL(resolve("out/index.html")).href;
  try {
    for (const width of [390, 1280]) {
      const page = await browser.newPage({ acceptDownloads: false, viewport: { width, height: 844 } });
      const problems: string[] = [];
      page.on("download", () => problems.push("Unexpected file transfer"));
      page.on("pageerror", error => problems.push(error.message));
      const link = (name: string | RegExp) => page.getByRole("link", { name });
      const button = (name: string) => page.getByRole("button", { name });
      const status = page.getByRole("status");
      await page.goto(site);
      await expect(status).toContainText("$2,000 available");
      await page.getByText("What would each lead see alone?").click();
      await expect(page.locator(".rp-timing")).toContainText("$6,000 left");
      await button("Read the client correction").click();
      await expect(page.locator(".rp-timing")).toContainText("$3,000 over");
      await page.getByText("What would each lead see alone?").click();
      await expect(status).toContainText("$7,000 over");
      await button("Split $3,000").click();
      await button("Ask Jo and Sam").click();
      const memo = page.getByRole("region", { name: "Finance memo" });
      await expect(memo).toContainText("Sam Reed requested more");
      await expect(status).toContainText("Scope mismatch");
      await expect(memo).toContainText("$100 above confirmed work");
      const impact = page.getByRole("row", { name: /Your proposal/ }).getByRole("cell");
      await expect(impact).toHaveText(["$100", "$100"]);
      await button("Match confirmed work").click();
      await expect(impact).toHaveText(["$0", "$0"]);
      await expect(link(/SafetyMP · Why two project leads/)).toHaveAttribute("target", "_blank");
      await button("Preview replacement").click();
      await expect(memo).toContainText("commitments to $21,000");
      await button("Copy draft").click();
      await expect(memo).toContainText("Reference mismatch");
      await expect(button("Preview Finance handoff")).toHaveCount(0);
      await button("Use signed order").click();
      await button("Preview Finance handoff").click();
      await expect(memo).toContainText("Finance handoff · PO-481");
      await button("−1 bp").click();
      await expect(page.getByTestId("technical-evidence")).toContainText("$6.00 over");
      await link(/Restore approval/).click();
      await expect(page.getByTestId("technical-evidence")).toContainText("Exact fit");
      await expect(memo).toContainText("commitments to $21,000");
      await expect(page.locator("a[download]")).toHaveCount(0);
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
      await expect(status).toContainText("Total fits");

      await page.goto(site + "?order=RD-07");
      await expect(link(/RD-07/)).toHaveAttribute("aria-current", "page");
      await button("Pending $1,600").click();
      await expect(status).toContainText("$1,600 over acceptance");
      await button("Posted $1,600").click();
      await expect(status).toContainText("Fully committed");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await link("Back to plan").click();
      await expect(status).toContainText("$2,000 available");

      await page.goto(site + "?progress=50&treatment=issue&trial=voided#technical/selected");
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Trace the billing decision");
      await link("Back to Friday close").click();
      await expect(status).toContainText("$2,000 available");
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
