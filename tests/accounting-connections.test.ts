import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  getAccountingConnectionSecrets,
  updateAccountingConnectionTokens,
  upsertAccountingConnection,
} from "@/lib/accounting/connections";
import { isXeroConfigured } from "@/lib/accounting/xero/config";
import { exchangeXeroAuthorizationCode, refreshXeroAccessToken } from "@/lib/accounting/xero/oauth";
import { isQuickBooksConfigured } from "@/lib/accounting/quickbooks/config";
import {
  exchangeQuickBooksAuthorizationCode,
  refreshQuickBooksAccessToken,
} from "@/lib/accounting/quickbooks/oauth";
import { decryptSecret } from "@/lib/crypto/token-vault";

const accountingConnection = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
  update: vi.fn(),
}));

type TestTransaction = { accountingConnection: typeof accountingConnection };

vi.mock("@/lib/tenancy/with-org-context", () => ({
  withOrgContext: (_org: string, run: (tx: TestTransaction) => unknown) => run({ accountingConnection }),
}));

const key = randomBytes(24).toString("base64url");
const tokens = {
  accessToken: "synthetic-access",
  refreshToken: "synthetic-refresh",
  tokenExpiresAt: new Date(0),
};

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("ACCOUNTING_TOKEN_ENCRYPTION_KEY", undefined);
  for (const provider of ["XERO", "QUICKBOOKS"]) {
    vi.stubEnv(`${provider}_CLIENT_ID`, "synthetic");
    vi.stubEnv(`${provider}_CLIENT_SECRET`, randomBytes(16).toString("hex"));
  }
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it.each([undefined, " ".repeat(32), ` ${key.slice(1)} `])(
  "rejects both persistence paths without a usable production key (case %#)",
  async (invalidKey) => {
    vi.stubEnv("ACCOUNTING_TOKEN_ENCRYPTION_KEY", invalidKey);
    await expect(upsertAccountingConnection("org", { ...tokens, tenantId: "tenant" }))
      .rejects.toThrow("key required");
    await expect(updateAccountingConnectionTokens("org", "QUICKBOOKS", tokens))
      .rejects.toThrow("key required");
    expect(accountingConnection.upsert).not.toHaveBeenCalled();
    expect(accountingConnection.update).not.toHaveBeenCalled();
  },
);

it("encrypts create, reconnect and refresh data and requires the same key to read it", async () => {
  vi.stubEnv("ACCOUNTING_TOKEN_ENCRYPTION_KEY", ` ${key} `);
  await upsertAccountingConnection("org", { ...tokens, tenantId: "tenant" });
  await updateAccountingConnectionTokens("org", "QUICKBOOKS", tokens);
  const { create, update } = accountingConnection.upsert.mock.calls[0][0];
  const { data } = accountingConnection.update.mock.calls[0][0];
  for (const row of [create, update, data]) {
    expect(decryptSecret(row.accessToken, key)).toBe(tokens.accessToken);
    expect(decryptSecret(row.refreshToken, key)).toBe(tokens.refreshToken);
  }
  accountingConnection.findUnique.mockResolvedValue(create);
  await expect(getAccountingConnectionSecrets("org")).resolves.toMatchObject(tokens);
  vi.stubEnv("ACCOUNTING_TOKEN_ENCRYPTION_KEY", undefined);
  await expect(getAccountingConnectionSecrets("org")).rejects.toThrow("key required");
  accountingConnection.findUnique.mockResolvedValue(tokens);
  await expect(getAccountingConnectionSecrets("org")).resolves.toMatchObject(tokens);
});

it.each([
  {
    name: "Xero",
    ready: isXeroConfigured,
    exchange: exchangeXeroAuthorizationCode,
    refresh: refreshXeroAccessToken,
  },
  {
    name: "QuickBooks",
    ready: isQuickBooksConfigured,
    exchange: exchangeQuickBooksAuthorizationCode,
    refresh: refreshQuickBooksAccessToken,
  },
])("checks storage before requesting or rotating $name tokens", async ({ ready, exchange, refresh }) => {
  expect(ready()).toBe(false);
  await expect(exchange("code")).rejects.toThrow("key required");
  await expect(refresh(tokens.refreshToken)).rejects.toThrow("key required");
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv("ACCOUNTING_TOKEN_ENCRYPTION_KEY", key);
  expect(ready()).toBe(true);
  vi.stubEnv("ACCOUNTING_TOKEN_ENCRYPTION_KEY", undefined);
  vi.stubEnv("NODE_ENV", "development");
  expect(ready()).toBe(true);
});
