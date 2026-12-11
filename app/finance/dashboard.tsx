import { CalendarDays, ChevronRight, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import { accountGroups, accountTypeMatches, isDebt, sumCents, type Account, type Entry } from "../../lib/finance";
import { DecorativeIcon, accountIcons } from "./finance-icon";
import { Action, dollars, pageLink, type FinancePage } from "./screens";

type BudgetProgress = { value: number; total: number };
type DashboardTotals = {
  fixed: { paid: number; planned: number } | null;
  spending: number | null;
  fun: { spent: number; budget: number | null; automatic: boolean } | null;
};

const monthName = new Intl.DateTimeFormat("en-US", { month: "long" });
const display = (cents: number | null) => cents === null ? "—" : dollars(cents);

const SpendingCard = ({ page, label, icon, value, detail, progress }: {
  page: FinancePage | "fixed" | "discretionary"; label: string; icon: LucideIcon; value: string; detail?: string; progress?: BudgetProgress;
}) => (
  <a className="finance-card metric-card spending-metric" href={pageLink(page)}>
    <span className="metric-label"><DecorativeIcon icon={icon} />{label}</span>
    <ChevronRight className="metric-chevron" size={16} strokeWidth={1.7} aria-hidden="true" />
    <strong className="metric-value">{value}</strong>
    {detail && <span className="metric-detail">{detail}</span>}
    {progress && progress.total > 0 && <progress className="metric-progress" aria-label={label + " progress"}
      max={progress.total} value={Math.min(progress.value, progress.total)} />}
  </a>
);

export const Dashboard = ({ accounts, totals, period, editAccount }: {
  accounts: Entry<Account>[] | null; totals: DashboardTotals; period: Date; editAccount: () => void;
}) => {
  const balances = accounts?.map(({ value }) => value);
  const assets = balances ? sumCents(balances.filter(({ type }) => !isDebt(type))) : null;
  const debt = balances ? sumCents(balances.filter(({ type }) => isDebt(type))) : null;
  const { fixed, spending, fun } = totals;
  const remaining = !fun || fun.budget === null ? null : fun.budget - fun.spent;
  const funValue = !fun ? "—" : remaining === null ? fun.automatic ? "Budget unavailable" : "Set a budget"
    : remaining < 0 ? dollars(-remaining) + " over budget" : dollars(remaining) + " left";

  return <div className="dashboard-bento">
    <section className="finance-card net-worth bento-worth" aria-labelledby="net-worth-label">
      <div>
        <h2 className="net-worth-label" id="net-worth-label">Net worth</h2>
        <strong className="hero-amount">{display(assets === null || debt === null ? null : assets - debt)}</strong>
      </div>
      <dl className="worth-breakdown">
        <div><dt>Assets</dt><dd>{display(assets)}</dd></div>
        <div><dt>Debt</dt><dd>{display(debt)}</dd></div>
      </dl>
    </section>
    <section className="bento-accounts" aria-labelledby="dashboard-accounts-title">
      <header className="section-heading"><h2 id="dashboard-accounts-title">Accounts</h2><Action onClick={editAccount}>Add account</Action></header>
      <div className="account-metrics">
        {accountGroups.map(({ name, types }) => {
          const members = balances?.filter(({ type }) => accountTypeMatches(type, types));
          if (name === "Other assets" && !members?.length) return null;
          return <a className="finance-card metric-card" href={pageLink("accounts")} key={name}>
            <span className="metric-label"><DecorativeIcon icon={accountIcons[name]} />{name}</span>
            <ChevronRight className="metric-chevron" size={16} strokeWidth={1.7} aria-hidden="true" />
            <strong className="metric-value">{display(members ? sumCents(members) : null)}</strong>
          </a>;
        })}
      </div>
    </section>
    <section className="bento-spending" aria-labelledby="dashboard-spending-title">
      <header className="section-heading"><h2 id="dashboard-spending-title">{monthName.format(period)} spending</h2></header>
      <div className="spending-metrics">
        <SpendingCard page="fixed" label="Fixed costs" icon={CalendarDays}
          value={fixed ? dollars(fixed.paid) + " paid" : "—"}
          detail={fixed && fixed.planned > 0 ? "of " + dollars(fixed.planned) + " planned" : undefined}
          progress={fixed ? { value: fixed.paid, total: fixed.planned } : undefined} />
        <SpendingCard page="discretionary" label="Variable Costs" icon={ShoppingCart}
          value={spending === null ? "—" : dollars(spending) + " spent"}
          detail="Includes Fun Money" />
        <SpendingCard page="fun" label="Fun money" icon={Wallet} value={funValue}
          detail={fun && fun.budget !== null ? dollars(fun.spent) + " spent of " + dollars(fun.budget) : undefined}
          progress={fun && fun.budget !== null ? { value: fun.spent, total: fun.budget } : undefined} />
      </div>
    </section>
  </div>;
};
