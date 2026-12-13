import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const VERSION = "v1";
const ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

function isUsableKey(key: string | undefined): boolean {
  return (key?.trim().length ?? 0) >= 32;
}

export function tokenEncryptionKey(): string | undefined {
  const key = process.env.ACCOUNTING_TOKEN_ENCRYPTION_KEY?.trim();
  return isUsableKey(key) ? key : undefined;
}

export function canStoreAccountingTokens(): boolean {
  return process.env.NODE_ENV !== "production" || Boolean(tokenEncryptionKey());
}

// Check before asking an OAuth provider to issue or rotate tokens.
export function requireTokenStorage(): void {
  if (!canStoreAccountingTokens()) {
    throw new Error("accounting token encryption key required");
  }
}

function deriveKey(secret: string): Buffer {
  return createHash("sha256").update(secret).digest();
}

function decodeField(field: string, size?: number): Buffer {
  const bytes = Buffer.from(field, "base64url");
  if (!bytes.length || (size !== undefined && bytes.length !== size) || bytes.toString("base64url") !== field) {
    throw new Error("invalid encrypted token payload");
  }
  return bytes;
}

export function encryptSecret(plaintext: string, secret: string): string {
  if (!plaintext) throw new Error("empty accounting token");
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, deriveKey(secret), iv, { authTagLength: TAG_BYTES });
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const fields = [iv, cipher.getAuthTag(), encrypted].map((bytes) => bytes.toString("base64url"));
  return [VERSION, ...fields].join(":");
}

export function decryptSecret(payload: string, secret: string): string {
  const fields = payload.split(":");
  const [version, ivB64, tagB64, dataB64] = fields;
  if (fields.length !== 4 || version !== VERSION || !ivB64 || !tagB64 || !dataB64) {
    throw new Error("invalid encrypted token payload");
  }
  const iv = decodeField(ivB64, IV_BYTES);
  const tag = decodeField(tagB64, TAG_BYTES);
  const data = decodeField(dataB64);
  const decipher = createDecipheriv(ALGO, deriveKey(secret), iv, { authTagLength: TAG_BYTES });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function maybeDecrypt(value: string, secret: string | undefined): string {
  if (!value.startsWith(`${VERSION}:`)) return value;
  if (!secret) throw new Error("accounting token encryption key required");
  return decryptSecret(value, secret);
}

export function maybeEncrypt(value: string, secret: string | undefined): string {
  if (process.env.NODE_ENV === "production" && !isUsableKey(secret)) {
    throw new Error("accounting token encryption key required");
  }
  return secret ? encryptSecret(value, secret) : value;
}
