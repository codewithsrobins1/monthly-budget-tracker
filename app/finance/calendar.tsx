"use client";

import { useEffect, useRef, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { Check, ChevronLeft, ChevronRight, LoaderCircle, LockKeyhole, RotateCcw, WalletCards, X } from "lucide-react";
import { dateKey, dateLabel, money, monthLabel, parseAmount, type DayEntry } from "../../lib/budget";
import { DecorativeIcon } from "./finance-icon";
import { emptyFun, saveFun, useFunMonth, withFunValue, type Connection, type FunPreview } from "./use-finance";

type Modal = { kind: "budget" } | { kind: "day" | "spend"; date: Date };
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const Calendar = ({ connection, today, month, online, navigate, preview, setPreview }: {
  connection: Connection | null; today: Date; month: Date; online: boolean; navigate: (step: number) => void;
  preview: FunPreview; setPreview: Dispatch<SetStateAction<FunPreview>>;
}) => {
  const key = dateKey(month).slice(0, 7);
  const todayKey = dateKey(today);
  const { data, ready: loaded, error: loadError, retry, acknowledge } = useFunMonth(connection, key, preview);
  const [modal, setModal] = useState<Modal | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const spent = Object.values(data.days).reduce((sum, day) => sum + day.cents, 0);
  const remaining = data.budget === null ? null : data.budget - spent;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const activeDay = modal && modal.kind !== "budget" ? data.days[dateKey(modal.date)] : undefined;
  const dayTitle = activeDay
    ? activeDay.cents > 0 ? "You spent money on this day" : "Congratulations, you saved money today"
    : "Did you spend money today?";

  const spendingAmount = modal?.kind === "spend" ? parseAmount(amount) : null;
  const spendingInvalid = modal?.kind === "spend" && (spendingAmount === null || spendingAmount === 0);
  const spendingError = spendingInvalid && amount.trim()
    ? spendingAmount === 0 ? "Enter a spending amount greater than $0." : "Enter an amount above $0 with up to two decimal places."
    : "";
  const modalOpen = modal !== null;
  useEffect(() => {
    if (modalOpen && !dialog.current?.open) dialog.current?.showModal();
    if (!modalOpen && dialog.current?.open) dialog.current.close();
  }, [modalOpen]);

  const open = (next: Modal) => {
    setModal(next);
    setError("");
    setStatus("");
    setNote("");
    setAmount(next.kind === "budget" && data.budget !== null ? (data.budget / 100).toFixed(2) : "");
  }

  const close = () => {
    if (!busy) setModal(null);
  }

  const save = async (value: number | DayEntry | null) => {
    if (!modal || busy) return;
    if (connection && !navigator.onLine) {
      setError("Reconnect to the internet and try again.");
      return;
    }
    const day = modal.kind === "budget" ? null : dateKey(modal.date);
    if (day && day > dateKey(new Date())) return;
    setError("");
    setBusy(true);
    try {
      if (connection) {
        await saveFun(connection, key, day, value);
        acknowledge(data, day, value);
      } else {
        setPreview((current) => ({ ...current, [key]: withFunValue(current[key] ?? emptyFun, day, value) }));
      }
      setStatus(day ? (value === null ? "Day reset." : "Day saved.") : "Budget saved.");
      setModal(null);
    } catch {
      setError("Couldn’t save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (spendingInvalid) return;
    const cents = parseAmount(amount);
    if (cents === null) {
      setError("Enter a valid budget with up to two decimal places.");
      return;
    }
    void save(modal?.kind === "budget" ? cents : { cents, note: note.trim() });
  }

  return (
    <>
      <section className="summary" aria-label="Monthly budget">
        <p className="summary-label budget-label"><DecorativeIcon icon={WalletCards} />Remaining Budget</p>
        <button className="button budget-button" disabled={!online || !loaded} onClick={() => open({ kind: "budget" })}>Set Budget</button>
        <p className="summary-prompt" role="status">
          {loaded && !loadError && data.budget === null && "No monthly budget yet. Select Set Budget to get started."}
        </p>
        <p className={remaining === null ? "balance" : remaining < 0 ? "balance negative" : "balance nonnegative"}>
          {remaining === null ? "—" : money.format(remaining / 100)}
        </p>
        <dl className="summary-detail">
          <div><dt>Spent</dt><dd>{loaded ? money.format(spent / 100) : "—"}</dd></div>
          <div><dt>Monthly Budget</dt><dd>{data.budget === null ? "—" : money.format(data.budget / 100)}</dd></div>
        </dl>
      </section>
      <section className="calendar fun-calendar" aria-labelledby="month-heading" aria-busy={!loaded && !loadError}>
        <div className="month-heading">
          <button className="button icon-button" aria-label="Previous month" onClick={() => navigate(-1)}><ChevronLeft size={20} /></button>
          <h2 id="month-heading" aria-live="polite">{monthLabel.format(month)}</h2>
          <button className="button icon-button" aria-label="Next month" onClick={() => navigate(1)}><ChevronRight size={20} /></button>
        </div>
        {loadError && <p className="banner" role="alert">Couldn’t load this month. <button className="button quiet" onClick={retry}>Retry</button></p>}
        {!loaded && !loadError && <p className="month-status" role="status">{online ? "Loading month…" : "Connect to load this month."}</p>}
        <div className="grid">
          {weekdays.map((label) => <abbr className="weekday" key={label} title={label}>{label.slice(0, 3)}</abbr>)}
          {Array.from({ length: month.getDay() }, (_, index) => <span key={`empty-${index}`} aria-hidden="true" />)}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const date = new Date(month.getFullYear(), month.getMonth(), index + 1);
            const id = dateKey(date);
            const future = id > todayKey;
            const entry = data.days[id];
            const state = future ? "locked" : !entry ? "unset" : entry.cents ? "spent" : "clear";
            const description = { locked: "locked", unset: "no entry", spent: "spent", clear: "no spend" }[state];
            return <button key={id} className={`day ${state}`} aria-label={`${dateLabel.format(date)}, ${description}`}
              aria-current={id === todayKey ? "date" : undefined} disabled={future || !loaded || !online}
              onClick={() => open({ kind: "day", date })}>
              <span className="day-number">{index + 1}</span>
              {future && <LockKeyhole className="day-mark" size={13} aria-hidden="true" />}
              {state === "clear" && <Check className="day-mark" size={13} aria-hidden="true" />}
              {state === "spent" && <span className="day-mark spend-mark" aria-hidden="true">$</span>}
            </button>;
          })}
        </div>
        <ul className="legend">
          <li><span className="legend-mark clear" aria-hidden="true"><Check size={14} /></span> No spend</li>
          <li><span className="legend-mark spent" aria-hidden="true">$</span> Spent</li>
          <li><span className="legend-mark locked" aria-hidden="true"><LockKeyhole size={13} /></span> Locked</li>
        </ul>
      </section>
      <p className="save-result" role="status">
        {status && <><Check size={16} aria-hidden="true" /> {status}</>}
      </p>
      <dialog className="finance-dialog fun-day-dialog" ref={dialog} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        {modal && <div className="dialog-content">
          <button className="button icon-button close" aria-label="Close" disabled={busy} onClick={close}><X size={20} /></button>
          <p className="dialog-context">{modal.kind === "budget" ? monthLabel.format(month) : dateLabel.format(modal.date)}</p>
          <h2 id="dialog-title">{modal.kind === "budget" ? "What is the monthly budget?" : modal.kind === "spend" ? "How much did you spend?" : dayTitle}</h2>
          {modal.kind === "day" ? (
            activeDay ? <>
              {activeDay.cents > 0 && <div className="entry-summary">
                <p className="entry-amount">{money.format(activeDay.cents / 100)}</p>
                {activeDay.note && <p className="entry-note">{activeDay.note}</p>}
              </div>}
              <div className="actions calendar-actions">
                {activeDay.cents > 0 && <button className="button secondary" disabled={busy || !online} onClick={() => {
                  setError("");
                  setAmount((activeDay.cents / 100).toFixed(2));
                  setNote(activeDay.note);
                  setModal({ kind: "spend", date: modal.date });
                }}>Edit spending</button>}
                <button className="button reset" disabled={busy || !online} onClick={() => void save(null)}><RotateCcw size={15} /> Reset day</button>
              </div>
            </> : <div className="actions">
              <button className="button secondary" disabled={busy || !online} onClick={() => void save({ cents: 0, note: "" })}>No</button>
              <button className="button primary" disabled={busy || !online} onClick={() => {
                setError("");
                setAmount("");
                setNote("");
                setModal({ kind: "spend", date: modal.date });
              }}>Yes</button>
            </div>
          ) : <form onSubmit={submit}>
            <label htmlFor="amount">Amount (USD)</label>
            <div className="amount-field"><span aria-hidden="true">$</span><input id="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" autoFocus
              value={amount} onChange={(event) => { setAmount(event.target.value); setError(""); }}
              aria-invalid={spendingError ? true : undefined} aria-describedby={spendingError ? "spending-amount-error" : undefined}
              required disabled={busy} /></div>
            {spendingError && <p className="form-error" id="spending-amount-error" role="alert">{spendingError}</p>}
            {modal.kind === "spend" && <><label htmlFor="note">Reason <span>(optional)</span></label>
              <textarea id="note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} disabled={busy} /></>}
            <div className="actions">
              {modal.kind === "spend" && <button className="button secondary" type="button" disabled={busy} onClick={() => {
                setError(""); setModal({ kind: "day", date: modal.date });
              }}>Back</button>}
              <button className="button primary" disabled={busy || !online || spendingInvalid}>{modal.kind === "budget" ? "Confirm" : "Update Spending"}</button>
            </div>
          </form>}
          <p className="saving-status" role="status">
            {busy && <><LoaderCircle size={16} aria-hidden="true" /> Saving changes…</>}
          </p>
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>}
      </dialog>
    </>
  );
}
