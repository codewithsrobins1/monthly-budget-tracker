"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pencil, Plus, X } from "lucide-react";
import { dateKey, money, monthLabel, parseAmount } from "../../lib/budget";
import {
  accountGroups, accountTypeMatches, accountTypes, amountInput, isDebt, monthFirstDay, monthKey,
  parseAccountBalance, sumCents, validDate, type Account, type AccountType, type Entry, type Expense,
  type FixedCost, type Payment,
} from "../../lib/finance";
import { Emoji } from "./preferences";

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

export type FinancePage = "home" | "fixed" | "discretionary" | "fun" | "accounts" | "appearance";
export const pageLink = (page: FinancePage) => page === "home" ? "#home" : "#" + page;

export const Dashboard = ({ accounts, totals, period, editAccount }: {
  accounts: Entry<Account>[] | null;
  totals: { fixed: { paid: number; planned: number } | null; spending: number | null; fun: string };
  period: Date;
  editAccount: () => void;
}) => {
  const balances = accounts?.map(({ value }) => value);
  const assets = balances ? sumCents(balances.filter(({ type }) => !isDebt(type))) : null;
  const debt = balances ? sumCents(balances.filter(({ type }) => isDebt(type))) : null;
  const display = (value: number | null) => value === null ? "—" : dollars(value);
  const rows = [
    { page: "fixed", label: "Fixed costs", emoji: "🗓️", value: totals.fixed ? `${dollars(totals.fixed.paid)} of ${dollars(totals.fixed.planned)} paid` : "—" },
    { page: "discretionary", label: "Discretionary", emoji: "🛒", value: totals.spending === null ? "—" : dollars(totals.spending) + " spent" },
    { page: "fun", label: "Fun money", emoji: "🎉", value: totals.fun },
  ] as const;
  return <>
    <div className="finance-hero net-worth">
      <div className="row-label"><Emoji>💰</Emoji><div><p>Net worth</p><strong className="hero-amount">{display(assets === null || debt === null ? null : assets - debt)}</strong></div></div>
      <div><p>Assets</p><strong>{display(assets)}</strong></div>
      <div><p>Debt</p><strong>{display(debt)}</strong></div>
    </div>
    <div className="dashboard-columns">
      <section className="finance-card">
        <h2>Accounts</h2>
        {accountGroups.map(({ name, types, emoji }) => {
          const members = balances?.filter(({ type }) => accountTypeMatches(type, types));
          if (name === "Other assets" && !members?.length) return null;
          return <a className="finance-row row-link" href={pageLink("accounts")} key={name}>
            <span className="row-label"><Emoji>{emoji}</Emoji>{name}</span><strong>{display(members ? sumCents(members) : null)}</strong>
            <ChevronRight size={16} aria-hidden="true" />
          </a>;
        })}
        <div className="card-action"><Action onClick={editAccount}>Add account</Action></div>
      </section>
      <section className="finance-card">
        <h2>{new Intl.DateTimeFormat("en-US", { month: "long" }).format(period)} spending</h2>
        {rows.map(({ page, label, value, emoji }) => <a className="finance-row row-link" href={pageLink(page)} key={page}>
          <span className="row-label"><Emoji>{emoji}</Emoji>{label}</span><strong>{value}</strong>
          <ChevronRight size={16} aria-hidden="true" />
        </a>)}
      </section>
    </div>
  </>;
};

export const Accounts = ({ accounts, edit }: { accounts: Entry<Account>[]; edit: (record: Entry<Account>) => void }) => {
  if (!accounts.length) return <p className="finance-card muted">Add an account to see your balances here and on Home.</p>;
  return <div className="dashboard-columns">
    {accountGroups.map(({ name, types, emoji }) => {
      const group = accounts.filter(({ value }) => accountTypeMatches(value.type, types));
      if (!group.length) return null;
      return <section className="finance-card account-card" key={name}>
        <h2 className="row-label"><Emoji>{emoji}</Emoji>{name}</h2>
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

export const FixedCosts = ({ costs, payments, month, current, edit, toggle, pending, online }: {
  costs: Entry<FixedCost>[]; payments: Entry<Payment>[]; month: string; current: boolean;
  edit: (record: Entry<FixedCost>) => void; toggle: (record: Entry<FixedCost>, paid: boolean) => void;
  pending: string | null; online: boolean;
}) => {
  const paid = new Map(payments.map(({ id, value }) => [id, value]));
  const currentCosts = costs.filter(({ value }) => value.startMonth <= month).sort((a, b) => a.value.dueDay - b.value.dueDay || a.value.name.localeCompare(b.value.name));
  const totals = fixedTotals(costs, payments, month);
  return <>
    <div className="finance-hero sage-hero"><Emoji>🗓️</Emoji><div>
      <p>{current ? "Paid this month" : "Recorded payments"}</p>
      <strong className="hero-amount">{dollars(totals.paid)}</strong>{current && <span> of {dollars(totals.planned)}</span>}
    </div></div>
    <section className="finance-card" aria-label={current ? "Fixed costs" : "Payment history"}>
      {current ? currentCosts.map((record) => {
        const payment = paid.get(record.id);
        return <div key={record.id} className={payment ? "finance-row paid-row" : "finance-row"}>
          <label className="row-label paid-label">
            <input type="checkbox" checked={Boolean(payment)} disabled={!online || pending !== null} onChange={(event) => toggle(record, event.target.checked)}
              aria-label={`Mark ${record.value.name} as ${payment ? "unpaid" : "paid"}`} />
            <span>{record.value.name}<small>{payment ? "Paid" : `Due day ${record.value.dueDay}`}</small></span>
          </label>
          <strong>{dollars(payment?.cents ?? record.value.cents)}</strong>
          <button className="button icon-button" aria-label={`Edit ${record.value.name}`} onClick={() => edit(record)}><Pencil size={16} aria-hidden="true" /></button>
        </div>;
      }) : payments.map(({ id, value }) => <div className="finance-row" key={id}><span>{value.name}</span><strong>{dollars(value.cents)}</strong><span className="muted">Paid</span></div>)}
      {current && !currentCosts.length && <p className="muted">Add a recurring bill to start tracking fixed costs.</p>}
      {!current && !payments.length && <p className="muted">No payments were recorded for this month.</p>}
    </section>
  </>;
};

export const Discretionary = ({ expenses, edit }: { expenses: Entry<Expense>[]; edit: (record: Entry<Expense>) => void }) => {
  const ordered = [...expenses].sort((a, b) => b.value.date.localeCompare(a.value.date) || a.value.name.localeCompare(b.value.name));
  return <>
    <div className="finance-hero"><Emoji>🛒</Emoji><div><p>Spent this month</p><strong className="hero-amount">{dollars(sumCents(expenses.map(({ value }) => value)))}</strong></div></div>
    <section className="finance-card" aria-label="Expenses">
      {ordered.map((record) => <button className="finance-row row-link" key={record.id} onClick={() => edit(record)}>
        <span>{record.value.name}<small>{new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(record.value.date + "T12:00:00"))}</small></span>
        <strong>{dollars(record.value.cents)}</strong><Pencil size={16} aria-hidden="true" />
      </button>)}
      {!ordered.length && <p className="muted">No discretionary expenses recorded this month.</p>}
    </section>
  </>;
};

export type Editor =
  | { kind: "account"; record?: Entry<Account> }
  | { kind: "cost"; record?: Entry<FixedCost> }
  | { kind: "expense"; record?: Entry<Expense> };
export type EditorValue = { kind: "account"; value: Account } | { kind: "cost"; value: FixedCost } | { kind: "expense"; value: Expense };
const editorLabel = { account: "account", cost: "fixed cost", expense: "expense" };

export const EditDialog = ({ editor, month, today, online, close, save }: {
  editor: Editor; month: string; today: Date; online: boolean; close: () => void; save: (value: EditorValue) => Promise<void>;
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const name = editor.record?.value.name ?? "";
  const amount = editor.record ? amountInput(editor.record.value.cents) : "";
  const date = editor.kind === "expense" && editor.record ? editor.record.value.date : month === monthKey(today) ? dateKey(today) : monthFirstDay(month);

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
    const cents = editor.kind === "account" ? parseAccountBalance(amountValue, accountType) : parseAmount(amountValue);
    if (!displayName || displayName.length > 80) { setError("Enter a name up to 80 characters."); return; }
    if (cents === null || (editor.kind !== "account" && cents === 0)) {
      setError(editor.kind === "account" ? "Enter a valid balance with up to two decimal places." : "Enter an amount above $0 with up to two decimal places.");
      return;
    }
    let result: EditorValue;
    if (editor.kind === "account") {
      if (!Object.hasOwn(accountTypes, accountType)) { setError("Choose an account type."); return; }
      result = { kind: "account", value: { name: displayName, type: accountType, cents } };
    } else if (editor.kind === "cost") {
      const dueDay = Number(fields.get("dueDay"));
      if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) { setError("Enter a due day from 1 to 31."); return; }
      result = { kind: "cost", value: { name: displayName, cents, dueDay, startMonth: editor.record?.value.startMonth ?? monthKey(today) } };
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
      <h2 id={title}>{editor.record ? "Edit" : "Add"} {editorLabel[editor.kind]}</h2>
      <form onSubmit={(event) => void submit(event)}>
        <fieldset disabled={busy}>
          <label htmlFor="entry-name">Name</label><input id="entry-name" name="name" defaultValue={name} maxLength={80} required autoFocus />
          {editor.kind === "account" && <>
            <label htmlFor="account-type">Account type</label>
            <select id="account-type" name="type" defaultValue={editor.record?.value.type ?? "checking"}>
              {Object.entries(accountTypes).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
            </select>
          </>}
          <label htmlFor="entry-amount">{editor.kind === "account" ? "Current balance (USD)" : "Amount (USD)"}</label>
          <input id="entry-amount" name="amount" inputMode="decimal" defaultValue={amount} required />
          {editor.kind === "cost" && <><label htmlFor="entry-due">Due day</label><input id="entry-due" name="dueDay" type="number" min={1} max={31} defaultValue={editor.record?.value.dueDay ?? 1} required /></>}
          {editor.kind === "expense" && <>
            <label htmlFor="entry-date">Date</label><input id="entry-date" name="date" type="date" defaultValue={date} max={dateKey(today)} required />
            <label htmlFor="entry-note">Note <span>(optional)</span></label><textarea id="entry-note" name="note" defaultValue={editor.record?.value.note} maxLength={300} />
          </>}
          <div className="actions"><button className="button secondary" type="button" onClick={close}>Cancel</button><button className="button primary" disabled={!online}>{editor.record ? "Save changes" : `Add ${editorLabel[editor.kind]}`}</button></div>
        </fieldset>
        {busy && <p className="muted" role="status">Saving…</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </div>
  </dialog>;
};
