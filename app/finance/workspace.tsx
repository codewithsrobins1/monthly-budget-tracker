"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, Settings, Wallet } from "lucide-react";
import { dateKey, type DayEntry } from "../../lib/budget";
import { monthKey, monthStart, previewData, sumCents, type Account, type Entry, type Expense, type FixedCost, type Payment, type Profile } from "../../lib/finance";
import { Calendar } from "./calendar";
import { Dashboard } from "./dashboard";
import { FunMoneyCard, IncomeCard, MonthlyPlanDialog, type MonthlyPlanAmount } from "./expense-plan";
import { Navigation, navigation } from "./navigation";
import { Onboarding } from "./onboarding";
import { Appearance, usePreferences } from "./preferences";
import {
  Accounts, Action, DataStatus, VariableCosts, EditDialog, FixedCosts, MonthPicker,
  fixedTotals, pageLink, type Editor, type EditorValue, type FinancePage,
} from "./screens";
import {
  completeOnboarding, editExpense, emptyFun, ExpenseEditConflict, saveFixedCost, saveFixedPayment, saveFun, saveFunBudget,
  saveRecord, useFunMonth, useRecords, withFunValue, type Connection, type FunBudget, type FunBudgetSelection, type FunPreview, type PreviewData,
} from "./use-finance";

const expenseSection = (hash: string) => hash === "#fixed" ? "fixed" : hash === "#discretionary" ? "discretionary" : null;
const getPage = (hash: string): FinancePage => expenseSection(hash) ? "expenses" : navigation.find(({ id }) => pageLink(id) === hash)?.id ?? "home";
const incomePath = "incomeMonths";
const overviewDate = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });
type Plan =
  | { kind: "income"; month: Date; amount: number | null; incomeKind?: MonthlyPlanAmount["kind"]; previousIncome?: number }
  | { kind: "budget"; month: Date };
const expensesPath = (period: string) => `spendingMonths/${period}/expenses`;
const samePayment = (a: Payment | undefined, b: Payment | undefined) => a?.name === b?.name && a?.cents === b?.cents;
type PendingPayment = { month: string; id: string; value: Payment | null };
const paymentsPath = (period: string) => `fixedMonths/${period}/payments`;

export const Workspace = ({ connection, now, online, preferences, notice, signOut }: {
  connection: Connection | null; now: Date; online: boolean;
  preferences: ReturnType<typeof usePreferences>; notice: string; signOut?: () => void;
}) => {
  const [hash, setHash] = useState("");
  const page = getPage(hash);
  const [selectedPeriod, setSelectedPeriod] = useState<Date>();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [preview, setPreview] = useState<PreviewData>({});
  const [funPreview, setFunPreview] = useState<FunPreview>({});
  const [dialog, setDialog] = useState<{ editor: Editor; month: string } | null>(null);
  const [pendingPayments, setPendingPayments] = useState<ReadonlyMap<string, PendingPayment>>(() => new Map());
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const previousPage = useRef<FinancePage | null>(null);
  const currentMonth = monthStart(now);
  const currentKey = monthKey(now);
  const expensesPage = page === "expenses";
  const timePage = expensesPage || page === "fun";
  const period = (timePage && selectedPeriod) || currentMonth;
  const key = monthKey(period);
  const upcoming = key > currentKey;
  const profile = useRecords<Profile>(connection, "settings", preview);
  const onboarded = profile.entries.some(({ id, value }) => id === "profile" && value.onboarded);
  const accounts = useRecords<Account>(connection, "accounts", preview, onboarded && (page === "home" || page === "accounts"));
  const fun = useFunMonth(connection, key, funPreview, onboarded && (page === "home" || timePage));
  const automatic = fun.ready && fun.data.budget?.mode === "remaining";
  const currentPeriod = key === currentKey;
  const loadBudgetInputs = expensesPage || (page === "fun" && (currentPeriod || automatic)) || (page === "home" && automatic);
  const fixed = useRecords<FixedCost>(connection, "fixed", preview, onboarded && currentPeriod && (page === "home" || timePage));
  const payments = useRecords<Payment>(connection, paymentsPath(key), preview, onboarded && (page === "home" || (expensesPage && !upcoming) || (page === "fun" && currentPeriod)));
  const expenses = useRecords<Expense>(connection, expensesPath(key), preview, onboarded && (page === "home" || loadBudgetInputs));
  const incomeMonths = useRecords<MonthlyPlanAmount>(connection, incomePath, preview, onboarded && loadBudgetInputs);
  const previewState = { preview, setPreview, setFunPreview };

  useEffect(() => {
    const update = () => {
      setHash(window.location.hash);
      setPlan(null);
      setMessage("");
      setActionError("");
    };
    setHash(window.location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    const section = expenseSection(hash);
    if (section && onboarded) document.getElementById(section)?.focus();
    else if (previousPage.current !== null && previousPage.current !== page) heading.current?.focus();
    previousPage.current = page;
  }, [page, hash, onboarded]);

  const changePeriod = (step: number) => {
    if (!timePage) return;
    const next = monthStart(period, step);
    setSelectedPeriod(monthKey(next) === currentKey ? undefined : next);
    setMessage("");
    setActionError("");
  };

  const showDemo = () => {
    setPreview({ ...previewData(now), settings: { profile: { onboarded: true } } });
    setFunPreview({ [currentKey]: { budget: { mode: "manual", cents: 25000 }, days: { [dateKey(now)]: { cents: 7000, note: "Sample entry" } } } });
  };

  const save = async (result: EditorValue) => {
    if (!dialog) return;
    const { editor, month } = dialog;
    const allowed = editor.kind === "new-expense"
      ? (result.kind === "cost" && month === currentKey) || (result.kind === "expense" && month <= currentKey)
      : result.kind === editor.kind;
    if (!allowed || (result.kind === "cost" && month !== currentKey)) throw new Error("Expense type unavailable for this month.");
    const id = editor.record?.id ?? crypto.randomUUID();
    if (result.kind === "account") await saveRecord(connection, setPreview, "accounts", id, result.value);
    if (result.kind === "cost") await saveFixedCost(connection, previewState, month, id, result.value);
    if (result.kind === "expense") {
      const target = expensesPath(result.value.date.slice(0, 7));
      try {
        if (editor.record) await editExpense(connection, setPreview, preview, expensesPath(month), target, id, result.value);
        else await saveRecord(connection, setPreview, target, id, result.value);
      } catch (error) {
        if (!(error instanceof ExpenseEditConflict)) throw error;
        setDialog(null);
        setActionError("This expense changed while it was open. Find it in its current month and try again.");
        return;
      }
    }
    setDialog(null);
    setMessage(result.kind === "expense" && result.value.date.slice(0, 7) !== month ? "Expense saved to its selected month." : "Changes saved.");
  };

  const writeFun = async (month: string, day: string, value: DayEntry | null) => {
    if (connection) {
      if (!navigator.onLine) throw new Error("Offline");
      await saveFun(connection, month, day, value);
      if (month === key) fun.acknowledge(fun.data, day, value);
    } else {
      setFunPreview((current) => ({ ...current, [month]: withFunValue(current[month] ?? emptyFun, day, value) }));
    }
  };

  const saveIncome = async (value: MonthlyPlanAmount) => {
    if (plan?.kind !== "income") return;
    await saveRecord(connection, setPreview, incomePath, monthKey(plan.month), value);
    setMessage("Income saved.");
  };

  const toggle = async (record: Entry<FixedCost>, paid: boolean) => {
    const { id, value: { name, cents } } = record;
    const pendingKey = key + "/" + id;
    if (pendingPayments.has(pendingKey) || !online || key !== currentKey) return;
    const previous = payments.entries.find((entry) => entry.id === id)?.value;
    const value = paid ? { name, cents } : null;
    setPendingPayments((current) => new Map(current).set(pendingKey, { month: key, id, value }));
    setMessage("");
    setActionError("");
    try {
      const saved = await saveFixedPayment(connection, previewState, key, id, paid);
      payments.acknowledge(id, saved && { name: saved.name, cents: saved.cents }, (current) => samePayment(current, previous));
      setMessage(paid ? `${name} marked paid.` : `${name} marked unpaid.`);
    } catch {
      setActionError("Couldn’t update the payment. Refresh and try again.");
    } finally {
      setPendingPayments((current) => {
        const next = new Map(current);
        next.delete(pendingKey);
        return next;
      });
    }
  };

  if (!profile.ready) return <main className="onboarding-shell"><div className="finance-card">
    <h1>Budget Tracker</h1><DataStatus {...profile} online={online} />
    {signOut && <button className="button secondary sign-out-action" onClick={signOut}>Sign out</button>}
  </div></main>;
  if (!onboarded) return <Onboarding online={online} finish={(records) => completeOnboarding(connection, setPreview, records)}
    showDemo={connection ? undefined : showDemo} signOut={signOut} />;

  const active = navigation.find(({ id }) => id === page)!;
  const opened = (next: Editor) => { setMessage(""); setActionError(""); setDialog({ editor: next, month: key }); };
  const fixedReady = currentPeriod ? fixed.ready && payments.ready : payments.ready;
  const pendingInMonth = new Map([...pendingPayments.values()].filter(({ month }) => month === key).map(({ id, value }) => [id, value]));
  const visiblePayments = payments.entries.filter(({ id }) => !pendingInMonth.has(id));
  for (const [id, value] of pendingInMonth) if (value) visiblePayments.push({ id, value });
  const fixedPlan = currentPeriod && fixedReady ? fixedTotals(fixed.entries, visiblePayments, key) : null;
  const retryBudgetInputs = () => { fixed.retry(); payments.retry(); expenses.retry(); incomeMonths.retry(); };
  const budgetInputError = incomeMonths.error || expenses.error || (currentPeriod && (fixed.error || payments.error));
  const homeErrors = accounts.error || fixed.error || payments.error || expenses.error || fun.error || (automatic && budgetInputError);
  const retryHome = () => { accounts.retry(); retryBudgetInputs(); fun.retry(); };
  const income = incomeMonths.ready ? incomeMonths.entries.find(({ id }) => id === key)?.value ?? null : null;
  const previousFixed = incomeMonths.entries.filter(({ id, value }) => id < key && value.kind === "fixed")
    .sort((a, b) => b.id.localeCompare(a.id))[0]?.value.cents;
  const funSpent = sumCents(Object.values(fun.data.days));
  const otherVariableCosts = expenses.ready ? sumCents(expenses.entries.map(({ value }) => value)) : null;
  const variableSpent = otherVariableCosts !== null && fun.ready ? otherVariableCosts + funSpent : null;
  const storedBudget = fun.data.budget;
  const fixedBasis = currentPeriod ? fixedPlan?.planned ?? null : storedBudget?.mode === "remaining" ? storedBudget.fixedCents : null;
  const calculatedBudget = income && fixedBasis !== null && otherVariableCosts !== null
    ? Math.max(0, income.cents - fixedBasis - otherVariableCosts) : null;
  const budget = !fun.ready ? null : storedBudget?.mode === "remaining" ? calculatedBudget : storedBudget?.cents ?? null;
  const automaticNotice = !currentPeriod && !automatic ? "Set up Use Remaining Funds from the current month."
    : budgetInputError ? "Couldn’t load the figures needed to calculate the budget."
    : !incomeMonths.ready || fixedBasis === null || otherVariableCosts === null ? "Loading the figures needed to calculate the budget…"
    : !income ? "Set monthly income in Expenses to use remaining funds." : undefined;
  const budgetNotice = automatic ? automaticNotice : undefined;
  const openBudget = () => setPlan({ kind: "budget", month: period });
  const saveBudget = async (choice: FunBudgetSelection) => {
    if (plan?.kind !== "budget" || !online) throw new Error("Budget changes are unavailable.");
    const month = monthKey(plan.month);
    if (choice.mode === "remaining" && (calculatedBudget === null || (!currentPeriod && !automatic))) {
      throw new Error("Remaining funds are unavailable.");
    }
    if (choice.mode === "remaining" && !currentPeriod && automatic) return;
    if (connection) {
      if (!navigator.onLine) throw new Error("Offline");
      const saved = await saveFunBudget(connection, month, choice);
      if (month === key) fun.acknowledge(fun.data, null, saved);
    } else {
      const saved: FunBudget = choice.mode === "remaining" ? { ...choice, fixedCents: fixedBasis ?? 0 } : choice;
      setFunPreview((current) => ({ ...current, [month]: withFunValue(current[month] ?? emptyFun, null, saved) }));
    }
    setMessage("Fun Money budget saved.");
  };
  const addExpenseAction = expensesPage && !upcoming
    ? <Action onClick={() => opened({ kind: "new-expense" })}>Add Expense</Action> : null;

  const funCard = <FunMoneyCard budget={budget} spent={funSpent} ready={fun.ready} automatic={automatic} budgetNotice={budgetNotice} onEdit={openBudget} />;

  return <div className={expensesPage ? "finance-layout finance-layout--fixed" : "finance-layout"} data-page={page}>
    <a href="#main-content" className="skip-link" onClick={(event) => {
      event.preventDefault();
      heading.current?.focus();
    }}>Skip to content</a>
    <div className="sidebar">
      <a className="brand" href={pageLink("home")}><Wallet size={24} aria-hidden="true" />Budget Tracker</a>
      {addExpenseAction && <div className="mobile-fixed-action add-expense-action">{addExpenseAction}</div>}
      <Navigation page={page} />
      {signOut && page !== "appearance" && <button className="button secondary sign-out-action side-sign-out" onClick={signOut}><LogOut size={17} aria-hidden="true" />Sign out</button>}
    </div>
    <main id="main-content" className="finance-main" aria-labelledby="finance-heading">
      <header className="page-header">
        <h1 key={page} ref={heading} id="finance-heading" tabIndex={-1}>{active.title}</h1>
        <div className="header-actions">
          {page === "home" && <time className="overview-date muted" dateTime={dateKey(now)}>{overviewDate.format(now)}</time>}
          {!connection && <span className="preview">Preview</span>}
          {page === "accounts" && <Action onClick={() => opened({ kind: "account" })}>Add account</Action>}
          {page === "appearance" ? signOut && <button type="button" className="button secondary sign-out-action" onClick={signOut}>
            <LogOut size={17} aria-hidden="true" />Sign out
          </button> : <a className="button icon-button mobile-settings" href={pageLink("appearance")} aria-label="Appearance"><Settings size={20} aria-hidden="true" /></a>}
        </div>
      </header>
      <div className="finance-content" key={page}>
        {!connection && <p className="preview-hint">Preview data stays in this session and clears on refresh.</p>}
        {!online && <p className="banner" role="status">You’re offline. Reconnect to make changes.</p>}
        {notice && <p className="banner" role="alert">{notice}</p>}
        {page === "home" && <>
          <DataStatus ready={accounts.ready && fixedReady && expenses.ready && fun.ready} error={homeErrors} retry={retryHome} online={online} />
          <Dashboard accounts={accounts.ready ? accounts.entries : null} editAccount={() => opened({ kind: "account" })} period={currentMonth}
            totals={{ fixed: fixedPlan, spending: variableSpent,
              fun: fun.ready ? { budget, spent: funSpent, automatic } : null }} />
        </>}
        {page === "accounts" && <><DataStatus {...accounts} online={online} />{accounts.ready && <Accounts accounts={accounts.entries} edit={(record) => opened({ kind: "account", record })} />}</>}
        {expensesPage && <div className="expenses-overview">
          <div className="expenses-toolbar">
            <MonthPicker month={period} previous={() => changePeriod(-1)} next={() => changePeriod(1)} />
            {addExpenseAction && <div className="desktop-fixed-action add-expense-action">{addExpenseAction}</div>}
          </div>
          <DataStatus {...incomeMonths} online={online} />
          <IncomeCard income={income} incomeReady={incomeMonths.ready} onEdit={() => {
            if (incomeMonths.ready) setPlan({ kind: "income", month: period, amount: income?.cents ?? null, incomeKind: income?.kind, previousIncome: previousFixed });
          }} />
          <div className="expenses-ledgers">
            <section className="expenses-section" aria-labelledby="fixed">
              <header className="section-heading"><h2 id="fixed" tabIndex={-1}>Fixed Costs</h2></header>
              {upcoming ? <p className="finance-card muted">Paid status is available when this month begins.</p> : <>
                <DataStatus ready={fixedReady} error={payments.error || (key === currentKey && fixed.error)} retry={() => { payments.retry(); fixed.retry(); }} online={online} />
                {fixedReady && <FixedCosts costs={fixed.entries} payments={visiblePayments} month={key} current={key === currentKey} edit={(record) => opened({ kind: "cost", record })}
                  toggle={(record, paid) => void toggle(record, paid)} pending={pendingInMonth} online={online} />}
              </>}
            </section>
            <section className="expenses-section" aria-labelledby="discretionary">
              <header className="section-heading"><h2 id="discretionary" tabIndex={-1}>Variable Costs</h2></header>
              <DataStatus {...expenses} online={online} />
              <DataStatus {...fun} online={online} />
              {expenses.ready ? <VariableCosts key={key} expenses={expenses.entries} spent={variableSpent} edit={(record) => opened({ kind: "expense", record })}>
                {funCard}
              </VariableCosts> : funCard}
            </section>
          </div>
        </div>}
        {page === "fun" && <>
          {automatic && budgetInputError && <DataStatus ready={false} error retry={retryBudgetInputs} online={online} />}
          <div className="fun-page"><Calendar key={key} today={now} month={period} online={online} navigate={changePeriod} monthData={fun}
            budget={budget} budgetNotice={budgetNotice} openBudget={openBudget} write={(day, value) => writeFun(key, day, value)} /></div>
        </>}
        {page === "appearance" && <Appearance {...preferences} />}
        <p className="save-result" role="status">{message}</p>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
      </div>
      {plan?.kind === "income" && <MonthlyPlanDialog {...plan} online={online} close={() => setPlan((current) => current === plan ? null : current)} save={saveIncome} />}
      {plan?.kind === "budget" && <MonthlyPlanDialog {...plan} online={online} close={() => setPlan((current) => current === plan ? null : current)}
        amount={budget} automatic={automatic} calculatedBudget={calculatedBudget} automaticNotice={automaticNotice} save={saveBudget} />}
      {dialog && <EditDialog editor={dialog.editor} month={dialog.month} today={now} online={online} close={() => setDialog(null)} save={save} />}
    </main>
  </div>;
};
