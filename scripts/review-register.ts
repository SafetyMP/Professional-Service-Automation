import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { parseRegister } from "../lib/billing/parse-register";
import { planRebill, reviewRegister } from "../lib/billing/review-register";

function load(file: string): unknown {
  const limit = 1_048_576;
  const fd = openSync(file, "r");
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.size > limit) throw new Error("Use a regular file up to 1 MiB.");
    const bytes = Buffer.alloc(info.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, null);
      if (!count) break;
      offset += count;
    }
    if (offset !== info.size) throw new Error("Register changed size during read.");
    try {
      return parseRegister(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, offset)));
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof TypeError || error instanceof RangeError) {
        throw new Error("Expected a UTF-8 JSON register.");
      }
      throw error;
    }
  } finally {
    closeSync(fd);
  }
}

try {
  const [file, flag, order, revision, ...lines] = process.argv.slice(2);
  const usage = "Usage: npm run review:register -- register.json [--plan ORDER REVISION DRAFT=CENTS ...]";
  if (!file || (flag !== undefined && (flag !== "--plan" || !order || !revision))) throw new Error(usage);
  const input = load(file);
  const result = flag === undefined ? { orders: reviewRegister(input) } : {
    proposal: planRebill(input, order, revision, lines.map(line => {
      const match = /^([A-Z0-9-]+)=(0|[1-9][0-9]*)$/.exec(line);
      if (!match) throw new Error(usage);
      return { id: match[1], amountCents: Number(match[2]) };
    })),
  };
  console.log(JSON.stringify({ currency: "USD", readOnly: true, ...result }, null, 2));
} catch (error) {
  console.error(error instanceof Error && !("code" in error) ? error.message : "Could not read the register.");
  process.exitCode = 1;
}
