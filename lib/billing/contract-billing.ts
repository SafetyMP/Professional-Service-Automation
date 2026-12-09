import { Decimal } from "@prisma/client/runtime/index-browser";
import { earnedProgressCents } from "./progress-earned.generated";

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeProgressBillAmount(
  contractAmount: string | number,
  invoicedTotal: string | number,
  percentComplete: number,
): number {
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
  if (earnedCents <= committedCents) return 0;
  return new Decimal((earnedCents - committedCents).toString()).div(100).toNumber();
}

export function resolveContractInvoiceAmount(params: {
  contractAmount: number | string | null;
  invoicedTotal: number | string;
  amount?: number;
  percentComplete?: number;
  defaultAmount?: number;
}): number {
  if (params.percentComplete != null) {
    return computeProgressBillAmount(
      params.contractAmount ?? 0,
      params.invoicedTotal,
      params.percentComplete,
    );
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
