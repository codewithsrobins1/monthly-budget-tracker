import { dateKey, parseAmount } from "./budget";

export const accountTypes = {
  checking: "Checking",
  savings: "Savings",
  investment: "Investment",
  asset: "Other asset",
  credit: "Credit card",
  loan: "Loan",
} as const;

export type AccountType = keyof typeof accountTypes;
export type Account = { name: string; type: AccountType; cents: number };
export type FixedCost = { name: string; cents: number; dueDay: number; startMonth: string };
export type Payment = Pick<FixedCost, "name" | "cents">;
export type Expense = { name: string; cents: number; date: string; note: string };
export type Profile = { onboarded: true };
export type Entry<T> = { id: string; value: T };

export const accountGroups = [
  { name: "Checking", types: ["checking"], emoji: "🏦" },
  { name: "Savings", types: ["savings"], emoji: "🐷" },
  { name: "Investments", types: ["investment"], emoji: "📈" },
  { name: "Other assets", types: ["asset"], emoji: "🏠" },
  { name: "Debt", types: ["credit", "loan"], emoji: "💳" },
] as const satisfies ReadonlyArray<{ name: string; types: readonly AccountType[]; emoji: string }>;

export const accountTypeMatches = (type: AccountType, group: readonly AccountType[]) => group.includes(type);
export const isDebt = (type: AccountType) => type === "loan" || type === "credit";
export const sumCents = <T extends { cents: number },>(entries: readonly T[]) =>
  entries.reduce((sum, { cents }) => sum + cents, 0);
export const monthKey = (date: Date) => dateKey(date).slice(0, 7);
export const monthStart = (date: Date, shift = 0) => new Date(date.getFullYear(), date.getMonth() + shift, 1);
export const amountInput = (cents: number) => (cents / 100).toFixed(2);
export const monthFirstDay = (month: string) => month + "-01";

export const parseAccountBalance = (input: string, type: AccountType) => {
  const normalized = input.trim();
  const negative = normalized.startsWith("-");
  const amount = parseAmount(negative ? normalized.slice(1) : normalized);
  if (amount === null || (negative && type !== "checking" && type !== "savings")) return null;
  return negative && amount !== 0 ? -amount : amount;
};

export const validDate = (input: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return false;
  return dateKey(new Date(input + "T12:00:00")) === input;
};

export const previewData = (today: Date): Record<string, Record<string, object>> => {
  const month = monthKey(today);
  return {
    settings: {},
    accounts: {
      checking: { type: "checking", name: "Checking", cents: 268000 },
      savings: { type: "savings", name: "Savings", cents: 850000 },
      brokerage: { type: "investment", name: "Brokerage", cents: 1200000 },
      retirement: { type: "investment", name: "Retirement", cents: 550000 },
      debt: { type: "credit", name: "Credit card", cents: 420000 },
    },
    fixed: {
      rent: { name: "Rent", cents: 145000, dueDay: 1, startMonth: month },
      car: { name: "Car payment", cents: 42000, dueDay: 15, startMonth: month },
      insurance: { name: "Insurance", cents: 15000, dueDay: 19, startMonth: month },
      internet: { name: "Internet", cents: 8000, dueDay: 22, startMonth: month },
    },
    [`fixedMonths/${month}/payments`]: { rent: { name: "Rent", cents: 145000 } },
    [`spendingMonths/${month}/expenses`]: {
      groceries: { name: "Groceries", cents: 12460, date: dateKey(today), note: "" },
      gas: { name: "Gas", cents: 4800, date: dateKey(today), note: "" },
      household: { name: "Household", cents: 6740, date: dateKey(today), note: "" },
    },
  };
};
