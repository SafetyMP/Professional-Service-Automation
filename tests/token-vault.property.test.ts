import { randomBytes } from "node:crypto";
import fc from "fast-check";
import { expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "@/lib/crypto/token-vault";

it("preserves mixed UTF-8 input at encoding boundaries and rejects noncanonical envelope fields", () => {
  const key = randomBytes(32).toString("hex");
  for (const length of [1, 2, 3, 15, 16, 17, 64, 257]) {
    for (const unit of ["a", "é", "🔹", ":\u0000\n"]) {
      const original = unit.repeat(length);
      const payload = encryptSecret(original, key);
      expect(decryptSecret(payload, key)).toBe(original);

      const [version, ...fields] = payload.split(":");
      expect(version).toBe("v1");
      expect(fields).toHaveLength(3);
      for (const [index, field] of fields.entries()) {
        expect(field).toMatch(/^[a-zA-Z0-9_-]+$/);
        for (const replacement of ["", field + "=", " " + field, field + "\n"]) {
          const changed = [...fields];
          changed[index] = replacement;
          const invalid = [version, ...changed].join(":");
          expect(() => decryptSecret(invalid, key)).toThrow("invalid encrypted token payload");
        }
      }
    }
  }
});

it("round trips generated Unicode tokens and rejects a noncanonical character anywhere in a field", () => {
  const key = randomBytes(32).toString("hex");
  fc.assert(
    fc.property(
      fc.string({ unit: "binary", minLength: 1, maxLength: 256 }),
      fc.integer({ min: 1, max: 3 }),
      fc.nat(),
      fc.constantFrom(" ", "=", "\n", ".", "\t"),
      (plaintext, fieldIndex, offset, extra) => {
        const payload = encryptSecret(plaintext, key);
        expect(decryptSecret(payload, key)).toBe(plaintext);
        const fields = payload.split(":");
        const field = fields[fieldIndex];
        const position = offset % (field.length + 1);
        fields[fieldIndex] = field.slice(0, position) + extra + field.slice(position);
        expect(() => decryptSecret(fields.join(":"), key)).toThrow("invalid encrypted token payload");
      },
    ),
    { seed: 20261213, numRuns: 512, endOnFailure: false },
  );
});
