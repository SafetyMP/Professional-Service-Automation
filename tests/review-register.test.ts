import { describe, expect, test } from "vitest";
import { reviewRegister } from "@/lib/billing/review-register";
import { parseRegister } from "@/lib/billing/parse-register";
import { progressBillingPosition } from "@/lib/billing/contract-billing";
import { billingSnapshot } from "../src/app/case/selection";
import sample from "../src/app/case/queue/register.json";

const original = sample.orders[0];
const review = (order: unknown) => reviewRegister({ currency: "USD", orders: [order] })[0];

describe("read-only corrected acceptance review", () => {
  test("preserves each superseded revision, separates orders and prioritizes dollar gaps", () => {
    const input = structuredClone(sample);
    input.orders.reverse();
    const [warehouse, issued, changed] = reviewRegister(input);
    expect(warehouse).toMatchObject({ id: "WD-14", reason: "commitment-excess", currentRevision: "A3",
      acceptedCents: 2100000, overcommittedCents: 700000, affectedDrafts: ["D-042", "D-043"] });
    expect(warehouse.revisions.map(r => r.acceptedCents)).toEqual([2400000, 3000000, 2100000]);
    expect(issued).toMatchObject({ id: "RD-07", reason: "issued-excess", overcommittedCents: 160000, affectedDrafts: [] });
    expect(changed).toMatchObject({ id: "LS-22", reason: "revision-review", overcommittedCents: 0, supersededDrafts: ["D-246"] });
    expect(input.orders.reverse()).toEqual(sample.orders);
  });

  test("one void leaves $1,000 exposed where the single-draft case shows $3,000 available", () => {
    expect(billingSnapshot(35, "void").available).toBe(3000);
    const after = review({ ...original, drafts: original.drafts.slice(1) });
    expect(after).toMatchObject({ issuedCents: 1800000, overcommittedCents: 100000, availableCents: 0, affectedDrafts: ["D-043"] });
    expect(review({ ...original, drafts: [] })).toMatchObject({ availableCents: 300000, reason: "within-limit" });
  });

  test("matches current billing math and an independent SUM of reservations across all 12 combinations", () => {
    for (const progress of [35, 40, 50] as const) for (const first of [true, false]) for (const second of [true, false]) {
      const drafts = original.drafts.filter((_, i) => i === 0 ? first : second);
      const revisions = original.revisions.map((r, i) => i === 2 ? { ...r, acceptedBps: progress * 100 } : r);
      const row = review({ ...original, drafts, revisions });
      const committed = 18000 + (first ? 6000 : 0) + (second ? 4000 : 0);
      const difference = (600 * progress - committed) * 100;
      expect(row.availableCents - row.overcommittedCents).toBe(difference);
      expect(Math.min(row.availableCents, row.overcommittedCents)).toBe(0);
      expect(progressBillingPosition(60000, committed, progress)).toEqual({
        available: row.availableCents / 100, overcommitted: row.overcommittedCents / 100, accepted: row.acceptedCents / 100,
      });
      if (!second) expect(billingSnapshot(progress, first ? "hold" : "void").overcommitted * 100).toBe(row.overcommittedCents);
    }
  });

  test("rounds half a cent up and distinguishes zero and full acceptance", () => {
    const result = (acceptedBps: number) => review({ ...original, contractCents: 3, issued: [], drafts: [],
      revisions: [{ ...original.revisions[0], acceptedBps }] }).acceptedCents;
    expect([0, 4999, 5000, 10000].map(result)).toEqual([0, 1, 2, 3]);
  });

  test("rejects ambiguous imports atomically", () => {
    const [a, b, c] = original.revisions;
    for (const revisions of [[], [a, c], [b, a], [a, b, { ...c, replaces: a.id }], [a, b, { ...c, id: a.id }],
      [a, { ...b, recordedAt: a.recordedAt }], [a, { ...b, recordedAt: "2026-02-31T09:00:00Z" }],
      [a, { ...b, acceptedBps: 10001 }]]) expect(() => review({ ...original, revisions })).toThrow();
    for (const change of [{ amountCents: 0 }, { amountCents: -1 }, { amountCents: 0.1 }, { amountCents: 1e12 },
      { revision: "NO" }, { id: "I-041" }, { owner: " " }, { id: "I-105" }, { extra: 1 }]) {
      const bad = { ...original, drafts: [{ ...original.drafts[0], ...change }] };
      expect(() => reviewRegister({ ...sample, orders: [sample.orders[1], bad] })).toThrow();
    }
    expect(() => reviewRegister({ ...sample, orders: [original, original] })).toThrow();
    expect(() => reviewRegister({ ...sample, currency: "EUR" })).toThrow();
  });

  test("rejects duplicate JSON fields and inexact lexical inputs before review", () => {
    expect(parseRegister(JSON.stringify(sample))).toEqual(sample);
    expect(() => parseRegister('{"a":1,"a":2}')).toThrow(/Duplicate/);
    expect(() => parseRegister('{"amountCents":3.00000000000000001}')).toThrow(/integer/);
  });
});
