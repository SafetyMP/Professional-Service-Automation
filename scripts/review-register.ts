import { closeSync, fstatSync, openSync, readSync } from "node:fs";
import { parseRegister } from "../lib/billing/parse-register";
import { reviewRegister } from "../lib/billing/review-register";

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
  if (process.argv.length !== 3) throw new Error("Usage: npm run review:register -- path/to/register.json");
  const orders = reviewRegister(load(process.argv[2]));
  console.log(JSON.stringify({ currency: "USD", readOnly: true, orders }, null, 2));
} catch (error) {
  console.error(error instanceof Error && !("code" in error) ? error.message : "Could not read the register.");
  process.exitCode = 1;
}
