import { z } from "zod";
import { earnedProgressCents } from "./progress-earned.generated";

// Bounded positive USD cents. Even 2,000 subtotals at the maximum sum exactly
// as JS integers. Use the existing Lean-generated rule for the product.
const cents = z.int().min(1).max(999_999_999_999);
const id = z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,39}$/);
const invoice = { id, amountCents: cents };
const revision = z.strictObject({
  id, replaces: id.nullable(), acceptedBps: z.int().min(0).max(10_000),
  recordedAt: z.iso.datetime({ precision: 0 }),
});
const orderSchema = z.strictObject({
  id, contractCents: cents,
  revisions: z.array(revision).min(1).max(100),
  issued: z.array(z.strictObject(invoice)).max(1000),
  drafts: z.array(z.strictObject({
    ...invoice, revision: id, owner: z.string().trim().min(1).max(60).regex(/^[\p{L}0-9 ._-]+$/u),
  })).max(1000),
});
const registerSchema = z.strictObject({ currency: z.literal("USD"), orders: z.array(orderSchema).min(1).max(100) });
export type ReviewOrder = z.infer<typeof orderSchema>;

function claim(seen: Set<string>, key: string, kind: string) {
  if (seen.has(key)) throw new Error(`Duplicate ${kind} identifier.`);
  seen.add(key);
}

function assess(order: ReviewOrder, documentIds: Set<string>) {
  const revisions = new Set<string>();
  let previous: z.infer<typeof revision> | undefined;
  const history = order.revisions.map(row => {
    claim(revisions, row.id, "revision");
    if (row.replaces !== (previous?.id ?? null) || (previous && row.recordedAt <= previous.recordedAt)) {
      throw new Error("Acceptance history must be one ordered chain, oldest first.");
    }
    previous = row;
    return {
      ...row,
      acceptedCents: Number(earnedProgressCents(BigInt(order.contractCents), BigInt(row.acceptedBps), BigInt(100))),
    };
  });
  const current = history[history.length - 1];
  for (const doc of [...order.issued, ...order.drafts]) claim(documentIds, doc.id, "billing document");
  if (order.drafts.some(draft => !revisions.has(draft.revision))) {
    throw new Error("A draft refers to an unknown acceptance revision.");
  }
  const issuedCents = order.issued.reduce((sum, row) => sum + row.amountCents, 0);
  const reservedCents = order.drafts.reduce((sum, row) => sum + row.amountCents, 0);
  const committedCents = issuedCents + reservedCents;
  const { acceptedCents } = current;
  const overcommittedCents = Math.max(0, committedCents - acceptedCents);
  const availableCents = Math.max(0, acceptedCents - committedCents);
  // A superseded reference needs evidence review even when the money still fits.
  // Do not assign an order-level shortfall to any one draft without an allocation rule.
  const supersededDrafts = order.drafts.filter(d => d.revision !== current.id).map(d => d.id);
  const affectedDrafts = overcommittedCents ? order.drafts.map(d => d.id) : supersededDrafts;
  const reason = issuedCents > acceptedCents ? "issued-excess"
    : overcommittedCents ? "commitment-excess" : supersededDrafts.length ? "revision-review" : "within-limit";
  return {
    ...order, revisions: history, currentRevision: current.id, reason, affectedDrafts, supersededDrafts,
    acceptedCents, issuedCents, reservedCents, committedCents, overcommittedCents, availableCents,
  } as const;
}

export type OrderReview = ReturnType<typeof assess>;

/** One complete register per organization. Reject the entire batch on ambiguous input. */
export function reviewRegister(input: unknown): OrderReview[] {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new Error(`Invalid register at ${issue.path.join(".") || "root"} (${issue.code}).`);
  }
  const orderIds = new Set<string>();
  const documents = new Set<string>();
  return parsed.data.orders.map(order => {
    claim(orderIds, order.id, "order");
    return assess(order, documents);
  }).sort((a, b) => b.overcommittedCents - a.overcommittedCents ||
    b.supersededDrafts.length - a.supersededDrafts.length || a.id.localeCompare(b.id, "en"));
}
