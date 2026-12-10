import { Decimal } from "@prisma/client/runtime/index-browser";
import { earnedProgressCents } from "./progress-earned.generated";

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function progressBillingPosition(
  contractAmount: string | number,
  invoicedTotal: string | number,
  percentComplete: number,
): { accepted: number; available: number; overcommitted: number } {
  const contract = new Decimal(contractAmount);
  if (!contract.isFinite() || contract.lte(0)) {
    throw new Error("Contract amount is required for progress billing");
  }
  if (!Number.isFinite(percentComplete) || percentComplete < 0 || percentComplete > 100) {
    throw new Error("Percent complete must be between 0 and 100");
  }

  // Decimal.toFixed() expands fractional percentages, including scientific notation.
  const [integer, fraction = ""] = new Decimal(percentComplete).toFixed().split(".");
  const scale = BigInt(10) ** BigInt(fraction.length);
  const contractCents = BigInt(contract.toFixed(2).replace(".", ""));
  const earnedCents = earnedProgressCents(contractCents, BigInt(integer + fraction), scale);
  const committed = new Decimal(invoicedTotal);
  const committedCents = BigInt(committed.toFixed(2).replace(".", ""));
  const asMoney = (cents: bigint) => new Decimal(cents.toString()).div(100).toNumber();
  return {
    accepted: asMoney(earnedCents),
    available: earnedCents > committedCents ? asMoney(earnedCents - committedCents) : 0,
    overcommitted: committedCents > earnedCents ? asMoney(committedCents - earnedCents) : 0,
  };
}

export function computeProgressBillAmount(
  contractAmount: string | number, invoicedTotal: string | number, percentComplete: number,
): number {
  return progressBillingPosition(contractAmount, invoicedTotal, percentComplete).available;
}

export function resolveContractInvoiceAmount(params: {
  contractAmount: number | string | null;
  invoicedTotal: number | string;
  amount?: number;
  percentComplete?: number;
  defaultAmount?: number;
}): number {
  if (params.percentComplete != null) {
    const position = progressBillingPosition(params.contractAmount ?? 0, params.invoicedTotal, params.percentComplete);
    if (position.overcommitted > 0) {
      throw new Error(`Existing invoice commitments exceed accepted progress by ${position.overcommitted.toFixed(2)}. Reconcile the sign-off and invoice register before drafting again.`);
    }
    return position.available;
  }

  const amount = params.amount ?? params.defaultAmount;
  if (amount == null || Number.isNaN(amount) || amount <= 0) {
    throw new Error("Invoice amount must be greater than zero");
  }

  if (params.contractAmount != null && new Decimal(params.contractAmount).gt(0)) {
    const remaining = new Decimal(params.contractAmount).minus(params.invoicedTotal).toDecimalPlaces(2);
    if (remaining.lt(amount)) {
      throw new Error(`Invoice amount exceeds remaining contract balance ($${remaining.toFixed(2)})`);
    }
  }

  return roundCurrency(amount);
}

export function contractLineDescription(
  billingModel: "FIXED_FEE" | "RETAINER",
  projectName: string,
  percentComplete?: number,
): string {
  if (billingModel === "RETAINER") {
    return `Retainer — ${projectName}`;
  }
  if (percentComplete != null && !Number.isNaN(percentComplete)) {
    return `Fixed fee — ${projectName} (${percentComplete}% complete)`;
  }
  return `Fixed fee — ${projectName}`;
}
