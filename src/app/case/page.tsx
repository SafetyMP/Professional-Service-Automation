import type { Metadata } from "next";
import { BillingCaseContent } from "./billing-content";
import { CaseState } from "./case-state";
import { readSelection, type Query } from "./selection";

export const metadata: Metadata = {
  title: "The Friday billing review | Professional services automation",
  description: "Act as the project accountant after a corrected sign-off. Reconcile draft D-042 and download a synthetic billing exception.",
};

export default async function BillingReviewPage({ searchParams }: { searchParams: Promise<Query> }) {
  return <CaseState initial={readSelection(await searchParams)}><BillingCaseContent /></CaseState>;
}
