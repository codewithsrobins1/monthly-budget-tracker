"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { CalendarDays, Check, ChevronLeft, ChevronRight, LoaderCircle, LockKeyhole, LogOut, RotateCcw, X } from "lucide-react";
import { GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from "firebase/auth";
import { collection, doc, onSnapshot, runTransaction, type Transaction } from "firebase/firestore";
import { connectFirebase } from "../lib/firebase";
import { googleSignInNotice } from "../lib/auth-notice";
import { dateKey, dateLabel, money, monthLabel, parseAmount, type DayEntry } from "../lib/budget";

type Firebase = NonNullable<ReturnType<typeof connectFirebase>>;
type MonthData = { budget: number | null; days: Record<string, DayEntry> };
type Modal = { kind: "budget" } | { kind: "day" | "spend"; date: Date };
const empty: MonthData = { budget: null, days: {} };
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function withSavedDay(days: MonthData["days"], day: string, entry: DayEntry | null) {
  const updated = { ...days };
  if (entry === null) delete updated[day];
  else updated[day] = entry;
  return updated;
}

export default function Home() {
  const [firebase, setFirebase] = useState<Firebase | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [today, setToday] = useState<Date | null>(null);
  const [offset, setOffset] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setToday(new Date());
      setOnline(navigator.onLine);
    };
    refresh();
    const timer = window.setInterval(refresh, 15_000);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    try {
      const services = connectFirebase();
      setFirebase(services);
      if (!services) {
        setReady(true);
        return;
      }
      if (services.authDomain === window.location.host) {
        void getRedirectResult(services.auth).catch((error: unknown) => {
          setNotice(googleSignInNotice(error));
        });
      }
      return onAuthStateChanged(services.auth, (account) => {
        setUser(account);
        setReady(true);
      }, () => {
        setNotice("Couldn’t connect to Firebase Authentication. Refresh to try again.");
        setReady(true);
      });
    } catch {
      setNotice("Couldn’t initialize Firebase. Check the web app configuration and refresh.");
    }
  }, []);

  async function googleSignIn() {
    if (!firebase || !navigator.onLine) return;
    setNotice("");
    setSigningIn(true);
    try {
      const provider = new GoogleAuthProvider();
      if (firebase.authDomain === window.location.host) await signInWithRedirect(firebase.auth, provider);
      else await signInWithPopup(firebase.auth, provider);
    } catch (error) {
      setNotice(googleSignInNotice(error));
    } finally {
      setSigningIn(false);
    }
  }

  const currentMonth = today ? today.getFullYear() * 12 + today.getMonth() : 0;
  const selectedMonth = offset ?? currentMonth;
  const month = new Date(Math.floor(selectedMonth / 12), selectedMonth % 12, 1);

  if (!ready || !today || (firebase && !user)) {
    return (
      <main className="auth-shell">
        <section className="sign-in" aria-labelledby="sign-in-title">
          <Image className="sign-in-mark" src="/icon.png" width={120} height={120} alt="" unoptimized priority />
          <h1 id="sign-in-title">Budget Tracker</h1>
          <p>Track spending and see what’s left each month.</p>
          {ready && firebase && <button className="button google-button" disabled={!online || signingIn} onClick={googleSignIn}>
            <Image src="/google-g.png" width={20} height={20} alt="" unoptimized />
            {signingIn ? "Connecting…" : "Continue with Google"}
          </button>}
          {!ready && !notice && <p className="auth-status" role="status">Loading…</p>}
          {!online && <p className="banner" role="status">You’re offline. Reconnect to sign in.</p>}
          {notice && <p className="banner" role="alert">{notice}</p>}
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand"><CalendarDays size={29} aria-hidden="true" /> Budget Tracker</div>
        {!firebase && <span className="preview">Preview mode</span>}
        {firebase && user && <button className="button icon-button sign-out" aria-label="Sign out" title="Sign out" onClick={() => {
          setNotice("");
          void signOut(firebase.auth).catch(() => setNotice("Couldn’t sign out. Try again."));
        }}><LogOut size={22} aria-hidden="true" /></button>}
      </header>
      {!online && <p className="banner" role="status">You’re offline. Reconnect to make changes.</p>}
      {notice && <p className="banner" role="alert">{notice}</p>}
      <Calendar
        key={user?.uid ?? "preview"}
        firebase={firebase} user={user} today={today} month={month} online={online}
        navigate={(step) => setOffset(selectedMonth + step === currentMonth ? null : selectedMonth + step)}
      />
    </main>
  );
}

function Calendar({ firebase, user, today, month, online, navigate }: {
  firebase: Firebase | null; user: User | null; today: Date; month: Date; online: boolean;
  navigate: (step: number) => void;
}) {
  const key = dateKey(month).slice(0, 7);
  const todayKey = dateKey(today);
  const [preview, setPreview] = useState<Record<string, MonthData>>({});
  const [remote, setRemote] = useState<{ key: string; budget?: number | null; days?: MonthData["days"] } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [modal, setModal] = useState<Modal | null>(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const uid = user?.uid;
  const loaded = !firebase || (remote?.key === key && remote.budget !== undefined && remote.days !== undefined);
  const data = firebase ? (loaded && remote ? { budget: remote.budget ?? null, days: remote.days ?? {} } : empty) : (preview[key] ?? empty);
  const spent = Object.values(data.days).reduce((sum, day) => sum + day.cents, 0);
  const remaining = data.budget === null ? null : data.budget - spent;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const activeDay = modal && modal.kind !== "budget" ? data.days[dateKey(modal.date)] : undefined;
  const dayTitle = activeDay
    ? activeDay.cents > 0 ? "You spent money on this day" : "Congratulations, you saved money today"
    : "Did you spend money today?";

  useEffect(() => {
    if (!firebase || !uid) return;
    setRemote(null);
    setLoadError("");
    const ref = doc(firebase.db, "users", uid, "months", key);
    const fail = () => setLoadError("Couldn’t load this month. Check your connection and Firestore rules, then try again.");
    const stopBudget = onSnapshot(ref, { includeMetadataChanges: true }, (snapshot) => {
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
      setRemote((current) => ({ ...(current?.key === key ? current : {}), key, budget: snapshot.data()?.cents ?? null }));
    }, fail);
    const stopDays = onSnapshot(collection(ref, "days"), { includeMetadataChanges: true }, (snapshot) => {
      if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
      const days = Object.fromEntries(snapshot.docs.map((day) => [day.id, day.data() as DayEntry]));
      setRemote((current) => ({ ...(current?.key === key ? current : {}), key, days }));
    }, fail);
    return () => { stopBudget(); stopDays(); };
  }, [firebase, uid, key, retry]);

  const modalOpen = modal !== null;
  useEffect(() => {
    if (modalOpen && !dialog.current?.open) dialog.current?.showModal();
    if (!modalOpen && dialog.current?.open) dialog.current.close();
  }, [modalOpen]);

  function open(next: Modal) {
    setModal(next);
    setError("");
    setStatus("");
    setNote("");
    setAmount(next.kind === "budget" && data.budget !== null ? (data.budget / 100).toFixed(2) : "");
  }

  function close() {
    if (!busy) setModal(null);
  }

  async function save(value: number | DayEntry | null) {
    if (!modal || busy) return;
    if (!navigator.onLine) {
      setError("Reconnect to the internet and try again.");
      return;
    }
    const day = modal.kind === "budget" ? null : dateKey(modal.date);
    if (day && day > dateKey(new Date())) return;
    setError("");
    setBusy(true);
    try {
      if (firebase && uid) {
        const monthRef = doc(firebase.db, "users", uid, "months", key);
        const ref = day ? doc(monthRef, "days", day) : monthRef;
        await runTransaction(firebase.db, async (transaction: Transaction) => {
          if (value === null) transaction.delete(ref);
          else transaction.set(ref, typeof value === "number" ? { cents: value } : value);
        });
        // Show the acknowledged write while the Firestore listeners catch up.
        setRemote((current) => {
          if (current?.key !== key) return current;
          if (typeof value === "number") {
            return current.budget === data.budget ? { ...current, budget: value } : current;
          }
          if (!day || !current.days) return current;
          const before = data.days[day];
          const latest = current.days[day];
          if (latest?.cents !== before?.cents || latest?.note !== before?.note) return current;
          return { ...current, days: withSavedDay(current.days, day, value) };
        });
      } else {
        setPreview((current) => {
          const existing = current[key] ?? empty;
          if (typeof value === "number") return { ...current, [key]: { ...existing, budget: value } };
          if (!day) return current;
          return { ...current, [key]: { ...existing, days: withSavedDay(existing.days, day, value) } };
        });
      }
      setStatus(day ? (value === null ? "Day reset." : "Day saved.") : "Budget saved.");
      setModal(null);
    } catch {
      setError("Couldn’t save. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cents = parseAmount(amount);
    if (cents === null || (modal?.kind === "spend" && cents === 0)) {
      setError(modal?.kind === "spend" ? "Enter an amount above $0 with up to two decimal places." : "Enter a valid budget with up to two decimal places.");
      return;
    }
    void save(modal?.kind === "budget" ? cents : { cents, note: note.trim() });
  }

  return (
    <>
      <section className="summary" aria-label="Monthly budget">
        <p className="summary-label">Remaining Budget</p>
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
      <section className="calendar" aria-labelledby="month-heading" aria-busy={!loaded && !loadError}>
        <div className="month-heading">
          <button className="button icon-button" aria-label="Previous month" onClick={() => navigate(-1)}><ChevronLeft size={20} /></button>
          <h1 id="month-heading" aria-live="polite">{monthLabel.format(month)}</h1>
          <button className="button icon-button" aria-label="Next month" onClick={() => navigate(1)}><ChevronRight size={20} /></button>
        </div>
        {loadError && <p className="banner" role="alert">{loadError} <button className="button quiet" onClick={() => setRetry(retry + 1)}>Retry</button></p>}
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
      {!firebase && <p className="preview-hint">Connect Firebase to save your budget and entries across devices. Preview entries clear on refresh.</p>}
      <p className="save-result" role="status">
        {status && <><Check size={16} aria-hidden="true" /> {status}</>}
      </p>
      <dialog className={modal?.kind === "budget" ? undefined : "day-dialog"} ref={dialog} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); close(); }}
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
              <button className="button reset" disabled={busy || !online} onClick={() => void save(null)}><RotateCcw size={15} /> Reset day</button>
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
              value={amount} onChange={(event) => setAmount(event.target.value)} required disabled={busy} /></div>
            {modal.kind === "spend" && <><label htmlFor="note">Reason <span>(optional)</span></label>
              <textarea id="note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} disabled={busy} /></>}
            <div className="actions">
              {modal.kind === "spend" && <button className="button secondary" type="button" disabled={busy} onClick={() => {
                setError(""); setModal({ kind: "day", date: modal.date });
              }}>Back</button>}
              <button className="button primary" disabled={busy || !online}>{modal.kind === "budget" ? "Confirm" : "Save spending"}</button>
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
