"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Banknote, WalletCards, X } from "lucide-react";
import { money, monthLabel, parseAmount } from "../../lib/budget";
import { amountInput } from "../../lib/finance";
import { DecorativeIcon } from "./finance-icon";
import type { FunBudgetSelection } from "./use-finance";

export type IncomeKind = "estimated" | "fixed";
export type MonthlyPlanAmount = { cents: number; kind: IncomeKind };
const incomeLabels = { estimated: "Estimated", fixed: "Fixed" } as const;
const formatAmount = (cents: number) => money.format(cents / 100);

export const IncomeCard = ({ income, incomeReady, onEdit }: {
  income: MonthlyPlanAmount | null; incomeReady: boolean; onEdit: () => void;
}) => {
  const title = useId();

  return <section className="finance-card monthly-plan-card" aria-labelledby={title} aria-busy={!incomeReady}>
    <header className="monthly-plan-heading">
      <h2 id={title}><DecorativeIcon icon={Banknote} />Monthly income</h2>
      <button className="button secondary" type="button" onClick={onEdit} disabled={!incomeReady}>
        {income ? "Edit income" : "Set income"}
      </button>
    </header>
    <div className="monthly-income-value">
      <strong>{incomeReady && income ? formatAmount(income.cents) : "—"}</strong>
      {incomeReady && income && <span className="monthly-income-kind">{incomeLabels[income.kind]}</span>}
    </div>
    {incomeReady && !income && <p className="muted monthly-plan-note">Income has not been set for this month.</p>}
  </section>;
};

export const FunMoneyCard = ({ budget, spent, ready, automatic, budgetNotice, onEdit }: {
  budget: number | null; spent: number; ready: boolean; automatic: boolean; budgetNotice?: string; onEdit: () => void;
}) => {
  const title = useId();

  const remaining = !ready || budget === null ? null : budget - spent;

  return <section className="finance-card monthly-plan-card" aria-labelledby={title} aria-busy={!ready}>
    <header className="monthly-plan-heading">
      <h2 id={title}><DecorativeIcon icon={WalletCards} />Fun Money</h2>
      <button className="button secondary" type="button" onClick={onEdit} disabled={!ready}>
        {budget === null ? "Set Fun Money budget" : "Edit Fun Money budget"}
      </button>
    </header>
    <dl className="monthly-plan-amounts">
      <div><dt>Budget</dt><dd>{budget !== null ? formatAmount(budget) : !ready || automatic ? "—" : "Not set"}</dd></div>
      <div><dt>Spent</dt><dd>{ready ? formatAmount(spent) : "—"}</dd></div>
      <div><dt>{remaining !== null && remaining < 0 ? "Over budget" : "Remaining"}</dt><dd>{remaining === null ? "—" : formatAmount(Math.abs(remaining))}</dd></div>
    </dl>
    {budgetNotice && <p className="muted monthly-plan-note">{budgetNotice}</p>}
    <a className="button quiet monthly-plan-link" href="#fun">
      Open Fun Money calendar<ArrowRight size={16} aria-hidden="true" />
    </a>
  </section>;
};

type PlanDialogProps = {
  month: Date; amount: number | null; online: boolean; close: () => void;
} & (
  | { kind: "income"; incomeKind?: IncomeKind; previousIncome?: number; save: (value: MonthlyPlanAmount) => Promise<void> }
  | { kind: "budget"; automatic: boolean; calculatedBudget: number | null; automaticNotice?: string; save: (value: FunBudgetSelection) => Promise<void> }
);

export const MonthlyPlanDialog = (props: PlanDialogProps) => {
  const { month, amount, online, close } = props;
  const isIncome = props.kind === "income";
  const previousIncome = props.kind === "income" ? props.previousIncome : undefined;
  const titleId = useId();
  const monthId = useId();
  const amountId = useId();
  const errorId = useId();
  const automaticId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const amountField = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [value, setValue] = useState(() => amount === null ? "" : amountInput(amount));
  const [mode, setMode] = useState<IncomeKind>(props.kind === "income" ? props.incomeKind ?? "estimated" : "estimated");
  const [automatic, setAutomatic] = useState(props.kind === "budget" && props.automatic);
  const [error, setError] = useState("");
  const [invalidAmount, setInvalidAmount] = useState(false);
  const [busy, setBusy] = useState(false);
  const automaticAmount = props.kind === "budget" ? props.calculatedBudget : null;

  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    node?.showModal();
    return () => {
      node?.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const updateAmount = (next: string) => {
    setValue(next);
    setInvalidAmount(false);
    setError("");
  };

  const reuse = (cents: number) => {
    updateAmount(amountInput(cents));
    setMode("fixed");
    amountField.current?.focus();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current || !online) return;
    if (automatic && automaticAmount === null) return;
    const cents = automatic ? automaticAmount : parseAmount(value);
    if (cents === null) {
      setInvalidAmount(true);
      setError("Enter an amount of $0 or more, with up to two decimal places.");
      amountField.current?.focus();
      return;
    }
    setError("");
    submitting.current = true;
    setBusy(true);
    try {
      if (props.kind === "income") await props.save({ cents, kind: mode });
      else await props.save(automatic ? { mode: "remaining" } : { mode: "manual", cents });
      close();
    } catch {
      setError("Couldn’t save. Check your connection and try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return <dialog ref={dialog} className="finance-dialog monthly-plan-dialog" aria-labelledby={titleId} aria-describedby={monthId}
    onCancel={(event) => { event.preventDefault(); if (!submitting.current) close(); }}>
    <div className="dialog-content">
      <button className="button icon-button close" type="button" aria-label="Close" onClick={close} disabled={busy}><X size={20} /></button>
      <p className="dialog-context" id={monthId}>{monthLabel.format(month)}</p>
      <h2 id={titleId}>{isIncome ? "Monthly income" : "Fun Money budget"}</h2>
      <form onSubmit={(event) => void submit(event)}>
        <fieldset disabled={busy}>
          {props.kind === "budget" && <>
            <label className="choice" htmlFor={automaticId}>
              <input type="checkbox" id={automaticId} checked={automatic} disabled={!automatic && automaticAmount === null}
                onChange={(event) => { setAutomatic(event.target.checked); setError(""); setInvalidAmount(false); }}
                aria-describedby={automaticId + "-help"} />Use Remaining Funds
            </label>
            <p id={automaticId + "-help"} className="muted monthly-plan-note">
              {props.automaticNotice ?? "Updates with income, planned fixed costs, and other discretionary spending."}
            </p>
          </>}
          {automatic ? <div className="monthly-income-value">
            <span>Calculated budget</span><strong>{automaticAmount === null ? "—" : formatAmount(automaticAmount)}</strong>
          </div> : <>
            <label htmlFor={amountId}>{isIncome ? "Take-home income (USD)" : "Amount (USD)"}</label>
            <input ref={amountField} id={amountId} inputMode="decimal" value={value} onChange={(event) => updateAmount(event.target.value)}
              placeholder="0.00" autoFocus required aria-invalid={invalidAmount || undefined} aria-describedby={invalidAmount ? errorId : undefined} />
          </>}
          {isIncome && <fieldset className="monthly-plan-mode">
            <legend>Income type</legend>
            {(Object.keys(incomeLabels) as IncomeKind[]).map((option) => <label className="choice" key={option}>
              <input type="radio" name="income-type" checked={mode === option} onChange={() => setMode(option)} />{incomeLabels[option]}
            </label>)}
          </fieldset>}
          {previousIncome !== undefined && <button className="button secondary reuse-income" type="button" onClick={() => reuse(previousIncome)}>
            Use previous fixed amount ({formatAmount(previousIncome)})
          </button>}
          <div className="actions">
            <button className="button secondary" type="button" onClick={close}>Cancel</button>
            <button className="button primary" disabled={!online || (automatic && automaticAmount === null)}>
              {isIncome ? "Save income" : "Save budget"}
            </button>
          </div>
        </fieldset>
        {!online && <p className="muted" role="status">Reconnect to save your changes.</p>}
        {busy && <p className="muted" role="status">Saving…</p>}
        {error && <p className="form-error" id={errorId} role="alert">{error}</p>}
      </form>
    </div>
  </dialog>;
};
