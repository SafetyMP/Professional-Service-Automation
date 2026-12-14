import { z } from "zod";
import { earnedProgressCents } from "./progress-earned.generated";

// Bounded positive USD cents. Even 2,000 subtotals at the maximum sum exactly
// as JS integers. Use the existing Lean-generated rule for the product.
const cents = z.int().min(1).max(999_999_999_999);
const id = z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,39}$/);
const invoice = { id, amountCents: cents };
const credit = z.discriminatedUnion("status", [
  z.strictObject({ ...invoice, invoiceId: id, status: z.literal("pending") }),
  z.strictObject({ ...invoice, invoiceId: id, status: z.literal("posted"), postingId: id }),
]);
const revision = z.strictObject({
  id, replaces: id.nullable(), acceptedBps: z.int().min(0).max(10_000),
  recordedAt: z.iso.datetime({ precision: 0 }),
});
const orderSchema = z.strictObject({
  id, contractCents: cents,
  revisions: z.array(revision).min(1).max(100),
  issued: z.array(z.strictObject(invoice)).max(1000),
  credits: z.array(credit).max(1000).optional(),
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

// A register is a snapshot. Each note appears once, at its latest status.
// Cap all proposed and posted notes together on their own original invoice.
function reconcile(order: ReviewOrder, documentIds: Set<string>, postingIds: Set<string>) {
  const balances = new Map(order.issued.map(row => [row.id, {
    invoiceId: row.id, issuedCents: row.amountCents, postedCents: 0,
    pendingCents: 0, netCents: row.amountCents,
  }]));
  for (const note of order.credits ?? []) {
    claim(documentIds, note.id, "billing document");
    const row = balances.get(note.invoiceId);
    if (!row) throw new Error("Credit must reference an issued invoice on the same order.");
    if (note.status === "posted") {
      claim(postingIds, note.postingId, "credit posting");
      row.postedCents += note.amountCents;
      row.netCents -= note.amountCents;
    } else {
      row.pendingCents += note.amountCents;
    }
    if (row.pendingCents > row.netCents) throw new Error("Credits exceed the original invoice.");
  }
  return [...balances.values()];
}

function assess(order: ReviewOrder, documentIds: Set<string>, postingIds: Set<string>) {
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
  const invoiceBalances = reconcile(order, documentIds, postingIds);
  const postedCreditCents = invoiceBalances.reduce((sum, row) => sum + row.postedCents, 0);
  const pendingCreditCents = invoiceBalances.reduce((sum, row) => sum + row.pendingCents, 0);
  const issuedCents = order.issued.reduce((sum, row) => sum + row.amountCents, 0);
  const reservedCents = order.drafts.reduce((sum, row) => sum + row.amountCents, 0);
  const netIssuedCents = issuedCents - postedCreditCents;
  const committedCents = netIssuedCents + reservedCents;
  const { acceptedCents } = current;
  const overcommittedCents = Math.max(0, committedCents - acceptedCents);
  const availableCents = Math.max(0, acceptedCents - committedCents);
  // A superseded reference needs evidence review even when the money still fits.
  // Do not assign an order-level shortfall to any one draft without an allocation rule.
  const supersededDrafts = order.drafts.filter(d => d.revision !== current.id).map(d => d.id);
  const affectedDrafts = overcommittedCents ? order.drafts.map(d => d.id) : supersededDrafts;
  const reason = netIssuedCents > acceptedCents ? "issued-excess"
    : overcommittedCents ? "commitment-excess" : supersededDrafts.length ? "revision-review" : "within-limit";
  return {
    ...order, revisions: history, currentRevision: current.id, reason, affectedDrafts, supersededDrafts,
    invoiceBalances, issuedCents, postedCreditCents, pendingCreditCents, netIssuedCents,
    acceptedCents, reservedCents, committedCents, overcommittedCents, availableCents,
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
  const postings = new Set<string>();
  return parsed.data.orders.map(order => {
    claim(orderIds, order.id, "order");
    return assess(order, documents, postings);
  }).sort((a, b) => b.overcommittedCents - a.overcommittedCents ||
    b.supersededDrafts.length - a.supersededDrafts.length || a.id.localeCompare(b.id, "en"));
}

/** Propose reductions to every open draft on one order. Never mutate the register.
 * The current sign-off is a planning assumption. Owners must still confirm scope.
 */
export function planRebill(input: unknown, orderId: string, revisionId: string,
  allocations: readonly { id: string; amountCents: number }[]) {
  const original = reviewRegister(input).find(row => row.id === orderId);
  if (!original) throw new Error("Unknown order.");
  if (original.currentRevision !== revisionId) throw new Error("Sign-off changed. Review the latest revision.");
  const requested = new Map<string, number>();
  for (const line of allocations) {
    if (requested.has(line.id)) throw new Error("Duplicate draft in proposal.");
    requested.set(line.id, line.amountCents);
  }
  if (requested.size !== original.drafts.length) throw new Error("Include every draft exactly once.");
  const lines = original.drafts.map(draft => {
    const amount = requested.get(draft.id);
    if (amount === undefined || !Number.isSafeInteger(amount) || amount < 0 || amount > draft.amountCents) {
      throw new Error("Each draft needs a proposal between zero and its original amount in integer cents.");
    }
    return { ...draft, proposedCents: amount, deferredCents: draft.amountCents - amount };
  });
  const proposedCents = lines.reduce((sum, line) => sum + line.proposedCents, 0);
  const deferredCents = original.reservedCents - proposedCents;
  const totalCents = original.netIssuedCents + proposedCents;
  return {
    original, lines, proposedCents, deferredCents, totalCents,
    overCents: Math.max(0, totalCents - original.acceptedCents),
    unusedCents: Math.max(0, original.acceptedCents - totalCents),
    requiresConfirmation: true,
  };
}
