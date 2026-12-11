"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Pencil, Plus, ShoppingCart, X } from "lucide-react";
import { dateKey, money, monthLabel, parseAmount } from "../../lib/budget";
import {
  accountGroups, accountTypeMatches, accountTypes, amountInput, monthFirstDay, monthKey,
  parseAccountBalance, sumCents, validDate, type Account, type AccountType, type Entry, type Expense,
  type FixedCost, type Payment,
} from "../../lib/finance";
import { DecorativeIcon, accountIcons } from "./finance-icon";

export const dollars = (cents: number) => money.format(cents / 100);
export const Action = ({ children, onClick }: { children: ReactNode; onClick: () => void }) =>
  <button className="button secondary" onClick={onClick}><Plus size={17} aria-hidden="true" />{children}</button>;

export const DataStatus = ({ ready, error, retry, online }: { ready: boolean; error: boolean; retry: () => void; online: boolean }) => {
  if (error) return <p className="banner" role="alert">Couldn’t load this data. <button className="button quiet" onClick={retry}>Retry</button></p>;
  return ready ? null : <p className="muted" role="status">{online ? "Loading…" : "Reconnect to load this data."}</p>;
};

export const MonthPicker = ({ month, next, previous, nextDisabled }: {
  month: Date; next: () => void; previous: () => void; nextDisabled?: boolean;
}) => (
  <div className="month-picker">
    <button className="button icon-button" type="button" aria-label="Previous month" onClick={previous}><ChevronLeft size={18} /></button>
    <p aria-live="polite">{monthLabel.format(month)}</p>
    <button className="button icon-button" type="button" aria-label="Next month" onClick={next} disabled={nextDisabled}><ChevronRight size={18} /></button>
  </div>
);

export type FinancePage = "home" | "expenses" | "fun" | "accounts" | "appearance";
export const pageLink = (page: FinancePage | "fixed" | "discretionary") => page === "home" ? "#home" : "#" + page;

export const Accounts = ({ accounts, edit }: { accounts: Entry<Account>[]; edit: (record: Entry<Account>) => void }) => {
  if (!accounts.length) return <p className="finance-card muted">Add an account to see your balances here and on Home.</p>;
  return <div className="dashboard-columns">
    {accountGroups.map(({ name, types }) => {
      const group = accounts.filter(({ value }) => accountTypeMatches(value.type, types));
      if (!group.length) return null;
      return <section className="finance-card account-card" key={name} aria-label={name}>
        <header className="account-card-header">
          <h2 className="row-label"><DecorativeIcon icon={accountIcons[name]} />{name}</h2>
          {group.length > 1 && <strong className="account-group-total">{dollars(sumCents(group.map(({ value }) => value)))}</strong>}
        </header>
        {group.map((record) => <button type="button" className="finance-row row-link" key={record.id} onClick={() => edit(record)}>
          <span>{record.value.name}</span><strong>{dollars(record.value.cents)}</strong><Pencil size={16} aria-hidden="true" />
        </button>)}
      </section>;
    })}
  </div>;
};

export const fixedTotals = (costs: Entry<FixedCost>[], payments: Entry<Payment>[], month: string) => {
  const paid = new Map(payments.map(({ id, value }) => [id, value]));
  const outstanding = costs.filter(({ id, value }) => value.startMonth <= month && !paid.has(id));
  const paidCents = sumCents(payments.map(({ value }) => value));
  return { paid: paidCents, planned: paidCents + sumCents(outstanding.map(({ value }) => value)) };
};

const expenseRowLimit = 5;
const shortExpenseDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

const ExpenseList = ({ label, rows, empty }: { label: string; rows: ReactNode[]; empty: string }) => {
  const [expanded, setExpanded] = useState(false);
  const moreRows = useId();
  const remaining = rows.length - expenseRowLimit;

  return <section className="finance-card compact-expense-list" aria-label={label}>
    {rows.slice(0, expenseRowLimit)}
    {remaining > 0 && <>
      <div className="expense-extra-rows" id={moreRows} hidden={!expanded}>
        {rows.slice(expenseRowLimit)}
      </div>
      <div className="expense-disclosure" data-expanded={expanded}>
        <button className="button quiet" type="button" aria-expanded={expanded} aria-controls={moreRows}
          onClick={() => setExpanded((open) => !open)}>
          {expanded ? "See less" : `See more (${remaining})`}
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
    </>}
    {!rows.length && <p className="muted">{empty}</p>}
  </section>;
};

export const FixedCosts = ({ costs, payments, month, current, edit, toggle, pending, online }: {
  costs: Entry<FixedCost>[]; payments: Entry<Payment>[]; month: string; current: boolean;
  edit: (record: Entry<FixedCost>) => void; toggle: (record: Entry<FixedCost>, paid: boolean) => void;
  pending: ReadonlyMap<string, Payment | null>; online: boolean;
}) => {
  const paid = new Map(payments.map(({ id, value }) => [id, value]));
  const currentCosts = costs.filter(({ value }) => value.startMonth <= month).sort((a, b) => a.value.dueDay - b.value.dueDay || a.value.name.localeCompare(b.value.name));
  const totals = fixedTotals(costs, payments, month);
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  const rows = current ? currentCosts.map((record) => {
    const { name, dueDay, cents } = record.value;
    const payment = paid.get(record.id);
    const saving = pending.has(record.id);
    const dueDate = new Date(year, monthNumber - 1, Math.min(dueDay, lastDay));
    const dueLabel = shortExpenseDate.format(dueDate);
    const status = payment ? "Paid. Due " + dueLabel : "Due " + dueLabel;
    return <div key={record.id} className={payment ? "finance-row compact-expense-row paid-row" : "finance-row compact-expense-row"}>
      <label className="row-label paid-label">
        <input type="checkbox" checked={Boolean(payment)} disabled={!online} aria-disabled={saving || undefined}
          onChange={(event) => { if (!saving) toggle(record, event.target.checked); }}
          aria-label={`Mark ${name} as ${payment ? "unpaid" : "paid"}`} aria-description={saving ? "Saving payment status. " + status : status} />
        <time className="fixed-cost-date" dateTime={dateKey(dueDate)}>{dueLabel}<span aria-hidden="true"> –</span></time>
        <span className="compact-expense-name" title={name}>{name}</span>
        {(saving || payment) && <small className="compact-expense-detail" aria-hidden="true">{saving ? "Saving…" : "(Paid)"}</small>}
      </label>
      <strong>{dollars(payment?.cents ?? cents)}</strong>
      <button className="button icon-button" type="button" aria-label={`Edit ${name}`} onClick={() => edit(record)}>
        <Pencil size={16} aria-hidden="true" />
      </button>
    </div>;
  }) : payments.map(({ id, value }) => <div className="finance-row compact-expense-row" key={id}>
    <span className="compact-expense-name" title={value.name}>{value.name}</span><strong>{dollars(value.cents)}</strong><span className="muted">(Paid)</span>
  </div>);

  return <>
    <dl className="finance-hero sage-hero fixed-payment-summary">
      <div><dt>{current ? "Paid this month" : "Recorded payments"}</dt><dd>{dollars(totals.paid)}</dd></div>
      {current && <div><dt>Outstanding</dt><dd>{dollars(totals.planned - totals.paid)}</dd></div>}
    </dl>
    <ExpenseList key={month} label={current ? "Fixed costs" : "Payment history"} rows={rows}
      empty={current ? "Add a recurring bill to start tracking fixed costs." : "No payments were recorded for this month."} />
  </>;
};

export const VariableCosts = ({ expenses, spent, edit, children }: {
  expenses: Entry<Expense>[]; spent: number | null; edit: (record: Entry<Expense>) => void; children?: ReactNode;
}) => {
  const ordered = [...expenses].sort((a, b) => b.value.date.localeCompare(a.value.date) || a.value.name.localeCompare(b.value.name));
  const rows = ordered.map((record) => {
    const { name, date, cents } = record.value;
    return <button className="finance-row compact-expense-row row-link" type="button" key={record.id} onClick={() => edit(record)}>
      <span className="row-label">
        <span className="compact-expense-name" title={name}>{name}</span>
        <time className="compact-expense-detail" dateTime={date}>{shortExpenseDate.format(new Date(date + "T12:00:00"))}</time>
      </span>
      <strong>{dollars(cents)}</strong><Pencil size={16} aria-hidden="true" />
    </button>;
  });
  return <>
    <div className="finance-hero variable-summary"><DecorativeIcon icon={ShoppingCart} /><div>
      <p>Spent this month</p><strong className="hero-amount">{spent === null ? "—" : dollars(spent)}</strong>
      <small>Includes Fun Money</small>
    </div></div>
    <ExpenseList label="Variable cost entries" rows={rows} empty="No other variable costs recorded this month." />
    {children}
  </>;
};

export type Editor =
  | { kind: "account"; record?: Entry<Account> }
  | { kind: "cost"; record: Entry<FixedCost> }
  | { kind: "expense"; record: Entry<Expense> }
  | { kind: "new-expense"; record?: never };
export type EditorValue = { kind: "account"; value: Account } | { kind: "cost"; value: FixedCost } | { kind: "expense"; value: Expense };
const editorLabel = { account: "account", cost: "fixed cost", expense: "expense" };

export const EditDialog = ({ editor, month, today, online, close, save }: {
  editor: Editor; month: string; today: Date; online: boolean; close: () => void; save: (value: EditorValue) => Promise<void>;
}) => {
  const isCurrentMonth = month === monthKey(today);
  const [category, setCategory] = useState<"cost" | "expense">(isCurrentMonth ? "cost" : "expense");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const isNewExpense = editor.kind === "new-expense";
  const kind = editor.kind === "new-expense" ? category : editor.kind;
  const fixedCost = editor.kind === "cost" ? editor.record.value : undefined;
  const expense = editor.kind === "expense" ? editor.record.value : undefined;
  const name = editor.record?.value.name ?? "";
  const amount = editor.record ? amountInput(editor.record.value.cents) : "";
  const date = expense?.date ?? (isCurrentMonth ? dateKey(today) : monthFirstDay(month));

  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    node?.showModal();
    return () => { node?.close(); opener?.focus(); };
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !online) return;
    const fields = new FormData(event.currentTarget);
    const displayName = String(fields.get("name") ?? "").trim();
    const amountValue = String(fields.get("amount") ?? "");
    const accountType = String(fields.get("type") ?? "") as AccountType;
    const cents = kind === "account" ? parseAccountBalance(amountValue, accountType) : parseAmount(amountValue);
    if (!displayName || displayName.length > 80) { setError("Enter a name up to 80 characters."); return; }
    if (cents === null || (kind !== "account" && cents === 0)) {
      setError(kind === "account" ? "Enter a valid balance with up to two decimal places." : "Enter an amount above $0 with up to two decimal places.");
      return;
    }
    let result: EditorValue;
    if (kind === "account") {
      if (!Object.hasOwn(accountTypes, accountType)) { setError("Choose an account type."); return; }
      result = { kind: "account", value: { name: displayName, type: accountType, cents } };
    } else if (kind === "cost") {
      const dueDay = Number(fields.get("dueDay"));
      if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) { setError("Enter a day of the month from 1 to 31 for the due date."); return; }
      result = { kind: "cost", value: { name: displayName, cents, dueDay, startMonth: fixedCost?.startMonth ?? monthKey(today) } };
    } else {
      const day = String(fields.get("date") ?? "");
      if (!validDate(day) || day > dateKey(today)) { setError("Enter a valid date up to today."); return; }
      result = { kind: "expense", value: { name: displayName, cents, date: day, note: String(fields.get("note") ?? "").trim() } };
    }
    setError("");
    setBusy(true);
    try { await save(result); }
    catch { setError("Couldn’t save. Check your connection and try again."); setBusy(false); }
  };

  return <dialog ref={dialog} className="finance-dialog" aria-labelledby={title} onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}>
    <div className="dialog-content">
      <button className="button icon-button close" type="button" aria-label="Close" onClick={close} disabled={busy}><X size={20} /></button>
      <h2 id={title}>{isNewExpense ? "Add Expense" : (editor.record ? "Edit " : "Add ") + editorLabel[kind]}</h2>
      <form onSubmit={(event) => void submit(event)}>
        <fieldset disabled={busy}>
          {isNewExpense && <>
            <label htmlFor="expense-category">Expense category</label>
            <select id="expense-category" value={category} onChange={({ target }) => setCategory(target.value === "cost" ? "cost" : "expense")}
              aria-describedby={isCurrentMonth ? undefined : "expense-category-hint"} autoFocus>
              <option value="cost" disabled={!isCurrentMonth}>Fixed</option>
              <option value="expense">Variable Costs</option>
            </select>
            {!isCurrentMonth && <p className="muted" id="expense-category-hint">Add recurring fixed costs from the current month.</p>}
          </>}
          <label htmlFor="entry-name">Name</label><input id="entry-name" name="name" defaultValue={name} maxLength={80} required autoFocus={!isNewExpense} />
          {editor.kind === "account" && <>
            <label htmlFor="account-type">Account type</label>
            <select id="account-type" name="type" defaultValue={editor.record?.value.type ?? "checking"}>
              {Object.entries(accountTypes).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
            </select>
          </>}
          <label htmlFor="entry-amount">{kind === "account" ? "Current balance (USD)" : "Amount (USD)"}</label>
          <input id="entry-amount" name="amount" inputMode="decimal" defaultValue={amount} required />
          {kind === "cost" && <>
            <label htmlFor="entry-due">Due Date <span>(day of the month)</span></label>
            <input id="entry-due" name="dueDay" type="number" min={1} max={31} defaultValue={fixedCost?.dueDay ?? 1} required />
          </>}
          {kind === "expense" && <>
            <label htmlFor="entry-date">Date</label><input id="entry-date" name="date" type="date" defaultValue={date} max={dateKey(today)} required />
            <label htmlFor="entry-note">Note <span>(optional)</span></label><textarea id="entry-note" name="note" defaultValue={expense?.note} maxLength={300} />
          </>}
          <div className="actions">
            <button className="button secondary" type="button" onClick={close}>Cancel</button>
            <button className="button primary" disabled={!online}>{editor.record ? "Save changes" : isNewExpense ? "Add Expense" : "Add account"}</button>
          </div>
        </fieldset>
        {busy && <p className="muted" role="status">Saving…</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </div>
  </dialog>;
};
