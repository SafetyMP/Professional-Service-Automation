import { randomBytes } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { decryptSecret, encryptSecret, maybeDecrypt, maybeEncrypt } from "@/lib/crypto/token-vault";

const key = randomBytes(32).toString("hex");

afterEach(() => vi.unstubAllEnvs());

it("round trips v1 tokens and rejects malformed or unauthenticated envelopes", () => {
  const payload = encryptSecret("synthetic-token", key);
  expect(decryptSecret(payload, key)).toBe("synthetic-token");
  expect(() => decryptSecret(payload, key + "x")).toThrow();
  const [version, iv, tag, data] = payload.split(":");
  const shortTag = Buffer.from(tag, "base64url").subarray(0, 12).toString("base64url");
  for (const invalid of [
    payload + ":extra", payload + "=", [version, iv, shortTag, data].join(":"),
    [version, iv.slice(1), tag, data].join(":"),
  ]) {
    expect(() => decryptSecret(invalid, key)).toThrow("invalid encrypted token payload");
  }
});

it("requires a key for encrypted reads and production writes while preserving legacy reads", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(() => maybeEncrypt("sample", undefined)).toThrow("key required");
  expect(() => maybeEncrypt("sample", key.slice(0, 31))).toThrow("key required");
  expect(() => maybeDecrypt(encryptSecret("sample", key), undefined)).toThrow("key required");
  expect(maybeDecrypt("legacy", key)).toBe("legacy");
  expect(maybeDecrypt(maybeEncrypt("sample", key), key)).toBe("sample");
});
