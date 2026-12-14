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
      await expect(status).toContainText("$2,000 left after billing both teams");
      await page.getByText("What would each lead see alone?").click();
      await expect(page.locator(".rp-timing")).toContainText("$6,000 left");
      const client = page.getByRole("region", { name: "Client perspective" });
      await expect(button("−1 bp")).toBeHidden();
      await expect(page.locator("#practice")).toBeHidden();
      await expect(page.locator(".rp-week")).toBeHidden();
      await button("Send both drafts").click();
      await expect(client).toContainText("Client disputes $7,000");
      await expect(page.locator(".rp-timing")).toContainText("$3,000 over");
      await page.getByText("What would each lead see alone?").click();
      await expect(status).toContainText("$7,000 over");
      await button("Hold both drafts").click();
      await expect(client).toContainText("$3,000 waits another cycle");
      await button("Review together").click();
      await expect(client).toContainText("$3,000 under review");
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
      await expect(memo).toContainText("Layout drawings $1,900 + Receiving plan $1,100");
      await button("Combined total only").click();
      await expect(memo).toContainText("The $100 error gets through");
      await button("Total, work and order").click();
      await expect(memo).toContainText("already catch the $100 error");
      await page.getByRole("link", { name: "Technical", exact: true }).click();
      const project = page.getByRole("region", { name: "Run a project week" });
      await project.getByRole("button", { name: "Approve 8 h" }).press("Enter");
      await expect(project).toContainText("32 / 40 h · 80%");
      await project.getByRole("button", { name: "Draft $1,200" }).click();
      await project.getByRole("button", { name: "Void draft" }).click();
      await expect(project).toContainText("Hold released");
      await project.getByRole("button", { name: "Fixed fee" }).click();
      await project.getByRole("button", { name: "Draft $1,200" }).click();
      await project.getByRole("slider", { name: /Client acceptance/ }).press("PageDown");
      await expect(project).toContainText("Over approval$600");
      await button("−1 bp").click();
      await expect(page.getByTestId("technical-evidence")).toContainText("$6.00 over");
      const trace = page.getByRole("region", { name: "Trace the calculation" });
      await expect(trace).toContainText("commitment-excess");
      await expect(trace).toContainText("overcommittedCents = 600");
      const repo = "https://github.com/SafetyMP/Professional-Service-Automation";
      const paths = ["", "src/app/case/plan/technical-check.tsx", "src/app/case/queue/register.json",
        "lib/billing/review-register.ts", "lib/billing/progress-earned.generated.ts",
        "tests/review-register.test.ts", "lib/billing/service.ts"];
      const sources = trace.getByRole("link");
      await expect(sources).toHaveCount(paths.length);
      for (const [index, path] of paths.entries()) {
        const source = sources.nth(index);
        const href = await source.getAttribute("href");
        assert.equal(href?.split("#")[0], path ? repo + "/blob/main/" + path : repo);
        await expect(source).toHaveAttribute("target", "_blank");
        await expect(source).toHaveAttribute("rel", "noopener noreferrer");
      }
      const explorer = page.getByRole("region", { name: "Explore the application" });
      await explorer.getByRole("combobox").selectOption({ label: "Project profitability" });
      await expect(explorer).toContainText("$5,000 margin");
      await explorer.getByRole("button", { name: "Milestones", exact: true }).click();
      await expect(explorer).toContainText("$3,500 margin");
      await expect(page.getByTestId("technical-evidence")).toContainText("$6.00 over");
      await button("+1 bp").click();
      await expect(trace).toContainText("within-limit");
      await expect(trace).toContainText("overcommittedCents = 0");
      await button("−1 bp").click();
      await link(/Restore approval/).click();
      await expect(page.getByTestId("technical-evidence")).toContainText("Exact fit");
      await expect(memo).toContainText("commitments to $21,000");
      await expect(page.locator("a[download]")).toHaveCount(0);
      await button("Send both drafts").click();
      await expect(memo).not.toContainText("Finance handoff");
      await expect(page.getByRole("region", { name: "Order reference" })).toHaveCount(0);
      await button("Replay the morning").click();
      await expect(status).toContainText("$2,000 left after billing both teams");
      await expect(memo).toHaveCount(0);
      await button("Review together").click();
      await button("Ask Jo and Sam").click();
      await button("Match confirmed work").click();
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
      await expect(status).toContainText("$2,000 left after billing both teams");

      await page.goto(site + "?progress=50&treatment=issue&trial=voided#technical/selected");
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Trace the billing decision");
      await expect(link("PSA on GitHub")).toHaveAttribute("href", repo);
      const lookup = link("Project and invoice lookup");
      await expect(lookup).toHaveAttribute("href", repo + "/blob/main/lib/billing/service.ts#L400-L451");
      await expect(lookup).toHaveAttribute("target", "_blank");
      await expect(lookup).toHaveAttribute("rel", "noopener noreferrer");
      await button("Count commitments").click();
      await expect(link("Progress billing formula")).toHaveAttribute("href", repo + "/blob/main/lib/billing/contract-billing.ts#L8-L34");
      await button("Apply the decision").click();
      await expect(link("Issue transaction and audit entry")).toHaveAttribute("href", repo + "/blob/main/lib/billing/service.ts#L639-L664");
      await link("Back to Friday close").click();
      await expect(status).toContainText("$2,000 left after billing both teams");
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
