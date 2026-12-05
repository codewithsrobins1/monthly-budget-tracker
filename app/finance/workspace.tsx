"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardCheck, House, LogOut, Settings, ShoppingCart, Sparkles, Wallet } from "lucide-react";
import { dateKey } from "../../lib/budget";
import { monthKey, monthStart, previewData, sumCents, type Account, type Entry, type Expense, type FixedCost, type Payment, type Profile } from "../../lib/finance";
import { Calendar } from "./calendar";
import { Onboarding } from "./onboarding";
import { Appearance, usePreferences } from "./preferences";
import {
  Accounts, Action, Dashboard, DataStatus, Discretionary, EditDialog, FixedCosts, MonthPicker,
  dollars, fixedTotals, pageLink, type Editor, type EditorValue, type FinancePage,
} from "./screens";
import { completeOnboarding, editExpense, ExpenseEditConflict, saveRecord, useFunMonth, useRecords, type Connection, type FunPreview, type PreviewData } from "./use-finance";

const navigation = [
  { id: "home", title: "Home", short: "Home", icon: House },
  { id: "fixed", title: "Fixed Costs", short: "Fixed", icon: ClipboardCheck },
  { id: "discretionary", title: "Discretionary", short: "Spending", icon: ShoppingCart },
  { id: "fun", title: "Fun Money", short: "Fun", icon: Sparkles },
  { id: "accounts", title: "Accounts", short: "Accounts", icon: Wallet },
  { id: "appearance", title: "Appearance", short: "Appearance", icon: Settings },
] as const;

const getPage = (): FinancePage => navigation.find(({ id }) => pageLink(id) === window.location.hash)?.id ?? "home";
type Route = { page: FinancePage; slide: "forward" | "backward" | null };
const pageOrder = (page: FinancePage) => navigation.findIndex(({ id }) => id === page);
const expensesPath = (period: string) => `spendingMonths/${period}/expenses`;
const paymentsPath = (period: string) => `fixedMonths/${period}/payments`;

export const Workspace = ({ connection, now, online, preferences, notice, signOut }: {
  connection: Connection | null; now: Date; online: boolean;
  preferences: ReturnType<typeof usePreferences>; notice: string; signOut?: () => void;
}) => {
  const [{ page, slide }, setRoute] = useState<Route>({ page: "home", slide: null });
  const [selectedPeriods, setSelectedPeriods] = useState<Partial<Record<"fixed" | "discretionary" | "fun", Date>>>({});
  const [preview, setPreview] = useState<PreviewData>({});
  const [funPreview, setFunPreview] = useState<FunPreview>({});
  const [dialog, setDialog] = useState<{ editor: Editor; month: string } | null>(null);
  const [pendingPayment, setPendingPayment] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const previousPage = useRef<FinancePage | null>(null);
  const currentMonth = monthStart(now);
  const currentKey = monthKey(now);
  const timePage = page === "fixed" || page === "discretionary" || page === "fun" ? page : null;
  const period = (timePage && selectedPeriods[timePage]) || currentMonth;
  const key = monthKey(period);
  const profile = useRecords<Profile>(connection, "settings", preview);
  const onboarded = profile.entries.some(({ id, value }) => id === "profile" && value.onboarded);
  const accounts = useRecords<Account>(connection, "accounts", preview, onboarded && (page === "home" || page === "accounts"));
  const fixed = useRecords<FixedCost>(connection, "fixed", preview, onboarded && (page === "home" || (page === "fixed" && key === currentKey)));
  const payments = useRecords<Payment>(connection, paymentsPath(key), preview, onboarded && (page === "home" || page === "fixed"));
  const expenses = useRecords<Expense>(connection, expensesPath(key), preview, onboarded && (page === "home" || page === "discretionary"));
  const fun = useFunMonth(connection, currentKey, funPreview, onboarded && page === "home");

  useEffect(() => {
    const update = () => {
      const next = getPage();
      setRoute((current) => next === current.page ? current : {
        page: next,
        slide: pageOrder(next) > pageOrder(current.page) ? "forward" : "backward",
      });
      setMessage("");
      setActionError("");
    };
    setRoute({ page: getPage(), slide: null });
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (previousPage.current !== null && previousPage.current !== page) heading.current?.focus();
    previousPage.current = page;
  }, [page]);

  const changePeriod = (step: number) => {
    if (!timePage) return;
    const next = monthStart(period, step);
    if (timePage !== "fun" && monthKey(next) > currentKey) return;
    setSelectedPeriods((current) => ({ ...current, [timePage]: monthKey(next) === currentKey ? undefined : next }));
    setMessage("");
    setActionError("");
  };

  const showDemo = () => {
    setPreview({ ...previewData(now), settings: { profile: { onboarded: true } } });
    setFunPreview({ [currentKey]: { budget: 25000, days: { [dateKey(now)]: { cents: 7000, note: "Sample entry" } } } });
  };

  const save = async (result: EditorValue) => {
    if (!dialog || result.kind !== dialog.editor.kind) return;
    const { editor, month } = dialog;
    const id = editor.record?.id ?? crypto.randomUUID();
    if (result.kind === "account") await saveRecord(connection, setPreview, "accounts", id, result.value);
    if (result.kind === "cost") await saveRecord(connection, setPreview, "fixed", id, result.value);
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

  const toggle = async (record: Entry<FixedCost>, paid: boolean) => {
    if (pendingPayment || !online || key !== currentKey) return;
    setPendingPayment(record.id);
    setMessage("");
    setActionError("");
    try {
      const { name, cents } = record.value;
      await saveRecord(connection, setPreview, paymentsPath(key), record.id, paid ? { name, cents } : null);
      setMessage(paid ? `${name} marked paid.` : `${name} marked unpaid.`);
    } catch {
      setActionError("Couldn’t update the payment. Refresh and try again.");
    } finally {
      setPendingPayment(null);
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
  const fixedReady = key === currentKey ? fixed.ready && payments.ready : payments.ready;
  const funRemaining = fun.data.budget === null ? null : fun.data.budget - sumCents(Object.values(fun.data.days));
  const funValue = !fun.ready ? "—" : funRemaining === null ? "Set a budget" :
    funRemaining < 0 ? dollars(-funRemaining) + " over budget" : dollars(funRemaining) + " left";
  const homeErrors = accounts.error || fixed.error || payments.error || expenses.error || fun.error;
  const retryHome = () => { accounts.retry(); fixed.retry(); payments.retry(); expenses.retry(); fun.retry(); };

  const fixedPage = page === "fixed";
  const fixedCostAction = fixedPage && key === currentKey
    ? <Action onClick={() => opened({ kind: "cost" })}>Add Fixed Cost</Action> : null;

  return <div className={fixedPage ? "finance-layout finance-layout--fixed" : "finance-layout"}>
    <a href="#main-content" className="skip-link" onClick={(event) => {
      event.preventDefault();
      heading.current?.focus();
    }}>Skip to content</a>
    <div className="sidebar">
      <a className="brand" href={pageLink("home")}><Wallet size={24} aria-hidden="true" />Budget Tracker</a>
      {fixedCostAction && <div className="mobile-fixed-action">{fixedCostAction}</div>}
      <nav aria-label="Main">
        {navigation.map(({ id, title, short, icon: Icon }) => <a key={id} href={pageLink(id)} aria-label={title} aria-current={page === id ? "page" : undefined}
          className={id === "appearance" ? "nav-link desktop-settings" : "nav-link"}>
          <Icon size={20} aria-hidden="true" /><span className="nav-full">{title}</span>
          <span className="nav-short" aria-hidden="true">{short}</span>
        </a>)}
      </nav>
      {signOut && page !== "appearance" && <button className="button secondary sign-out-action side-sign-out" onClick={signOut}><LogOut size={17} aria-hidden="true" />Sign out</button>}
    </div>
    <main id="main-content" className="finance-main" data-page-slide={slide ?? undefined} aria-labelledby="finance-heading">
      <header className="page-header">
        <h1 key={page} ref={heading} id="finance-heading" tabIndex={-1}>{active.title}</h1>
        <div className="header-actions">
          {!connection && <span className="preview">Preview</span>}
          {page === "accounts" && <Action onClick={() => opened({ kind: "account" })}>Add account</Action>}
          {page === "discretionary" && <Action onClick={() => opened({ kind: "expense" })}>Add expense</Action>}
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
            totals={{ fixed: fixedReady ? fixedTotals(fixed.entries, payments.entries, key) : null,
              spending: expenses.ready ? sumCents(expenses.entries.map(({ value }) => value)) : null, fun: funValue }} />
        </>}
        {page === "accounts" && <><DataStatus {...accounts} online={online} />{accounts.ready && <Accounts accounts={accounts.entries} edit={(record) => opened({ kind: "account", record })} />}</>}
        {(page === "fixed" || page === "discretionary") && <MonthPicker month={period} previous={() => changePeriod(-1)} next={() => changePeriod(1)} nextDisabled={key === currentKey} />}
        {page === "fixed" && <>
          <DataStatus ready={fixedReady} error={payments.error || (key === currentKey && fixed.error)} retry={() => { payments.retry(); fixed.retry(); }} online={online} />
          {fixedReady && <FixedCosts costs={fixed.entries} payments={payments.entries} month={key} current={key === currentKey} edit={(record) => opened({ kind: "cost", record })}
            toggle={(record, paid) => void toggle(record, paid)} pending={pendingPayment} online={online} />}
          {fixedCostAction && <div className="desktop-fixed-action">{fixedCostAction}</div>}
        </>}
        {page === "discretionary" && <><DataStatus {...expenses} online={online} />{expenses.ready && <Discretionary expenses={expenses.entries} edit={(record) => opened({ kind: "expense", record })} />}</>}
        {page === "fun" && <div className="fun-page"><Calendar key={key} connection={connection} today={now} month={period} online={online} navigate={changePeriod} preview={funPreview} setPreview={setFunPreview} /></div>}
        {page === "appearance" && <Appearance {...preferences} />}
        <p className="save-result" role="status">{message}</p>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
      </div>
      {dialog && <EditDialog editor={dialog.editor} month={dialog.month} today={now} online={online} close={() => setDialog(null)} save={save} />}
    </main>
  </div>;
};
