import { ChartNoAxesCombined, CreditCard, House, Landmark, PiggyBank, type LucideIcon } from "lucide-react";
import type { accountGroups } from "../../lib/finance";

export const accountIcons = {
  Checking: Landmark,
  Savings: PiggyBank,
  Investments: ChartNoAxesCombined,
  "Other assets": House,
  Debt: CreditCard,
} satisfies Record<(typeof accountGroups)[number]["name"], LucideIcon>;

export const DecorativeIcon = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span className="decorative-icon" data-decorative-icon aria-hidden="true">
    <Icon size={18} strokeWidth={1.75} focusable="false" />
  </span>
);
