import { RebillPlan } from "./rebill-plan";

export const metadata = {
  title: "Friday close | Project accounting",
  description: "Allocate two competing billing requests after a consulting client revises its sign-off.",
};

export default function PlanPage() {
  return <RebillPlan queueHref="/case/queue" />;
}
