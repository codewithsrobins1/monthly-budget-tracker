export type DayEntry = { cents: number; note: string };
export const maxCents = 99_999_999_999;
export const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 });
export const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
export const dateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "full" });

export function dateKey(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseAmount(value: string) {
  const input = value.trim();
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(input)) return null;
  const [dollars, fraction = ""] = input.split(".");
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents <= maxCents ? cents : null;
}
