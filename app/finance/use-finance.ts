"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { collection, doc, getDocFromServer, getDocsFromServer, onSnapshot, runTransaction, type Firestore } from "firebase/firestore";
import type { DayEntry } from "../../lib/budget";
import type { Account, Entry, Expense, FixedCost, Payment, Profile } from "../../lib/finance";

export type Connection = { db: Firestore; uid: string };
export type PreviewData = Record<string, Record<string, object>>;
type SetPreview = Dispatch<SetStateAction<PreviewData>>;
export type FunBudget = { mode: "manual"; cents: number } | { mode: "remaining"; fixedCents: number };
export type FunBudgetSelection = Extract<FunBudget, { mode: "manual" }> | { mode: "remaining" };
export type FunMonth = { budget: FunBudget | null; days: Record<string, DayEntry> };
export type FunPreview = Record<string, FunMonth>;
export const emptyFun: FunMonth = { budget: null, days: {} };
const emptyRecords: Record<string, object> = {};

const userCollection = ({ db, uid }: Connection, path: string) => collection(db, "users", uid, path);
const updatePreview = (current: PreviewData, path: string, id: string, value: object | null) => {
  const records = { ...current[path] };
  if (value === null) delete records[id];
  else records[id] = value;
  return { ...current, [path]: records };
};

export const useRecords = <T extends object,>(connection: Connection | null, path: string, preview: PreviewData, enabled = true) => {
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{ key: string; entries: Entry<T>[]; error: boolean }>();
  const db = connection?.db;
  const uid = connection?.uid;
  const key = uid + ":" + path + ":" + attempt;
  useEffect(() => {
    if (!db || !uid || !enabled) return;
    return onSnapshot(userCollection({ db, uid }, path), { includeMetadataChanges: true }, (result) => {
      if (result.metadata.fromCache || result.metadata.hasPendingWrites) return;
      setSnapshot({ key, entries: result.docs.map((record) => ({ id: record.id, value: record.data() as T })), error: false });
    }, () => setSnapshot((current) => ({ key, entries: current?.key === key ? current.entries : [], error: true })));
  }, [db, uid, path, key, enabled]);

  if (!connection) return {
    entries: Object.entries(preview[path] ?? emptyRecords).map(([id, value]) => ({ id, value: value as T })),
    ready: true, error: false, retry: () => {}, acknowledge: () => {},
  };

  return {
    entries: snapshot?.key === key ? snapshot.entries : [],
    ready: snapshot?.key === key && !snapshot.error,
    error: snapshot?.key === key && snapshot.error,
    retry: () => setAttempt((value) => value + 1),
    acknowledge: (id: string, value: T | null, unchanged: (current: T | undefined) => boolean) => setSnapshot((current) => {
      if (current?.key !== key || current.error) return current;
      const existing = current.entries.find((entry) => entry.id === id);
      if (!unchanged(existing?.value)) return current;
      const entries = current.entries.filter((entry) => entry.id !== id);
      if (value) entries.push({ id, value });
      return { ...current, entries };
    }),
  };
};

export const saveRecord = async (connection: Connection | null, setPreview: SetPreview, path: string, id: string, value: object | null) => {
  if (!connection) {
    setPreview((current) => updatePreview(current, path, id, value));
    return;
  }
  const ref = doc(userCollection(connection, path), id);
  await runTransaction(connection.db, async (transaction) => {
    if (value === null) transaction.delete(ref);
    else transaction.set(ref, value);
  });
};

export class ExpenseEditConflict extends Error {}

export const editExpense = async (
  connection: Connection | null, setPreview: SetPreview, preview: PreviewData, from: string, to: string, id: string, value: Expense,
) => {
  if (!connection) {
    const canEdit = (data: PreviewData) => Object.hasOwn(data[from] ?? emptyRecords, id)
      && (from === to || !Object.hasOwn(data[to] ?? emptyRecords, id));
    if (!canEdit(preview)) throw new ExpenseEditConflict();
    setPreview((current) => {
      if (!canEdit(current)) return current;
      const source = from === to ? current : updatePreview(current, from, id, null);
      return updatePreview(source, to, id, value);
    });
    return;
  }
  const origin = doc(userCollection(connection, from), id);
  await runTransaction(connection.db, async (transaction) => {
    if (!(await transaction.get(origin)).exists()) throw new ExpenseEditConflict();
    if (from === to) {
      transaction.update(origin, value);
      return;
    }
    const target = doc(userCollection(connection, to), id);
    if ((await transaction.get(target)).exists()) throw new ExpenseEditConflict();
    transaction.delete(origin);
    transaction.set(target, value);
  });
};

export const completeOnboarding = async (connection: Connection | null, setPreview: SetPreview, accounts: Account[]) => {
  const profile: Profile = { onboarded: true };
  if (!connection) {
    const opening = accounts.map((account) => ({ account, id: crypto.randomUUID() }));
    setPreview((current) => opening.reduce((data, { account, id }) => updatePreview(data, "accounts", id, account),
      updatePreview(current, "settings", "profile", profile)));
    return;
  }
  const settings = userCollection(connection, "settings");
  const accountCollection = userCollection(connection, "accounts");
  const profileRef = doc(settings, "profile");
  const opening = accounts.map((account) => ({ account, ref: doc(accountCollection) }));
  await runTransaction(connection.db, async (transaction) => {
    if ((await transaction.get(profileRef)).exists()) return;
    for (const { account, ref } of opening) transaction.set(ref, account);
    transaction.set(profileRef, profile);
  });
};

const monthRef = ({ db, uid }: Connection, month: string) => doc(db, "users", uid, "months", month);
const fixedVersionRef = ({ db, uid }: Connection, month: string) => doc(db, "users", uid, "fixedMonths", month);
const paymentCollection = (connection: Connection, month: string) => collection(fixedVersionRef(connection, month), "payments");
const paymentsPath = (month: string) => "fixedMonths/" + month + "/payments";
const isCents = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export const normalizeFunBudget = (value: unknown): FunBudget | null => {
  if (typeof value !== "object" || value === null) return null;
  if ("mode" in value && value.mode === "remaining") {
    return "fixedCents" in value && isCents(value.fixedCents) ? { mode: "remaining", fixedCents: value.fixedCents } : null;
  }
  return (!("mode" in value) || value.mode === "manual") && "cents" in value && isCents(value.cents)
    ? { mode: "manual", cents: value.cents }
    : null;
};

const equalFunBudgets = (a: FunBudget | null, b: FunBudget | null) => {
  if (a === null || b === null) return a === b;
  if (a.mode === "manual") return b.mode === "manual" && a.cents === b.cents;
  return b.mode === "remaining" && a.fixedCents === b.fixedCents;
};

type FunValue = number | FunBudget | DayEntry | null;

export const withFunValue = (current: FunMonth, day: string | null, value: FunValue): FunMonth => {
  if (day === null) {
    const budget = normalizeFunBudget(typeof value === "number" ? { cents: value } : value);
    return budget ? { ...current, budget } : current;
  }
  if (typeof value === "number" || (value !== null && "mode" in value)) return current;
  const days = { ...current.days };
  if (value === null) delete days[day];
  else days[day] = value;
  return { ...current, days };
};

export const useFunMonth = (connection: Connection | null, month: string, preview: FunPreview, enabled = true) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; budget?: FunBudget | null; days?: FunMonth["days"]; error?: boolean }>();
  const db = connection?.db;
  const uid = connection?.uid;
  const key = uid + ":" + month + ":" + attempt;
  useEffect(() => {
    if (!db || !uid || !enabled) return;
    const ref = monthRef({ db, uid }, month);
    const update = (patch: { budget?: FunBudget | null; days?: FunMonth["days"]; error?: boolean }) =>
      setResult((current) => ({ ...(current?.key === key ? current : {}), key, ...patch }));
    const fail = () => update({ error: true });
    const confirmed = (metadata: { fromCache: boolean; hasPendingWrites: boolean }) => !metadata.fromCache && !metadata.hasPendingWrites;
    const stopBudget = onSnapshot(ref, { includeMetadataChanges: true }, (snapshot) => {
      if (confirmed(snapshot.metadata)) update({ budget: normalizeFunBudget(snapshot.data()) });
    }, fail);
    const stopDays = onSnapshot(collection(ref, "days"), { includeMetadataChanges: true }, (snapshot) => {
      if (confirmed(snapshot.metadata)) update({ days: Object.fromEntries(snapshot.docs.map((day) => [day.id, day.data() as DayEntry])) });
    }, fail);
    return () => { stopBudget(); stopDays(); };
  }, [db, uid, month, key, enabled]);
  const matching = result?.key === key ? result : undefined;
  return {
    data: connection ? { budget: matching?.budget ?? null, days: matching?.days ?? {} } : preview[month] ?? emptyFun,
    ready: !connection || (matching?.budget !== undefined && matching?.days !== undefined && !matching.error),
    error: Boolean(matching?.error),
    retry: () => setAttempt((value) => value + 1),
    acknowledge: (before: FunMonth, day: string | null, value: FunValue) => setResult((current) => {
      if (current?.key !== key || current.budget === undefined || current.days === undefined) return current;
      if (day) {
        const last = current.days[day];
        if (last?.cents !== before.days[day]?.cents || last?.note !== before.days[day]?.note) return current;
      } else if (!equalFunBudgets(before.budget, current.budget)) return current;
      return { ...current, ...withFunValue({ budget: current.budget, days: current.days }, day, value) };
    }),
  };
};

const contribution = (month: string, cost: FixedCost | undefined, payment: Payment | undefined) =>
  payment?.cents ?? (cost && cost.startMonth <= month ? cost.cents : 0);

const checkedFixedCents = (cents: number) => {
  if (!isCents(cents)) throw new Error("Fixed costs must total a safe nonnegative number of cents.");
  return cents;
};

const versionOf = (record: { data: () => { version?: number } | undefined }) => record.data()?.version ?? 0;

export const saveFunBudget = async (connection: Connection, month: string, selection: FunBudgetSelection): Promise<FunBudget> => {
  const ref = monthRef(connection, month);
  if (selection.mode === "manual") {
    await runTransaction(connection.db, async (transaction) => { transaction.set(ref, selection); });
    return selection;
  }
  const version = fixedVersionRef(connection, month);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const before = versionOf(await getDocFromServer(version));
    const [costs, payments] = await Promise.all([
      getDocsFromServer(userCollection(connection, "fixed")), getDocsFromServer(paymentCollection(connection, month)),
    ]);
    const paid = new Map(payments.docs.map((entry) => [entry.id, entry.data() as Payment]));
    const paidCents = [...paid.values()].reduce((sum, payment) => sum + payment.cents, 0);
    const fixedCents = checkedFixedCents(costs.docs.reduce((sum, entry) =>
      sum + (paid.has(entry.id) ? 0 : contribution(month, entry.data() as FixedCost, undefined)), paidCents));
    const budget = { mode: "remaining", fixedCents } as const;
    const saved = await runTransaction(connection.db, async (transaction) => {
      if (versionOf(await transaction.get(version)) !== before) return false;
      transaction.set(ref, budget);
      return true;
    });
    if (saved) return budget;
  }
  throw new Error("Fixed costs changed while setting the budget. Try again.");
};

export const saveFun = async (connection: Connection, month: string, day: string | null, value: number | DayEntry | null) => {
  if (day === null && typeof value === "number") {
    await saveFunBudget(connection, month, { mode: "manual", cents: value });
    return;
  }
  if (day === null || typeof value === "number") throw new Error("Invalid Fun Money day write.");
  const target = doc(monthRef(connection, month), "days", day);
  await runTransaction(connection.db, async (transaction) => {
    if (value === null) transaction.delete(target);
    else transaction.set(target, value);
  });
};

type FixedPreview = { preview: PreviewData; setPreview: SetPreview; setFunPreview: Dispatch<SetStateAction<FunPreview>> };
type FixedChange = { kind: "cost"; value: FixedCost } | { kind: "payment"; paid: boolean };

const fixedChange = (month: string, cost: FixedCost | undefined, payment: Payment | undefined, change: FixedChange) => {
  if (change.kind === "cost") return {
    value: change.value,
    delta: contribution(month, change.value, payment) - contribution(month, cost, payment),
  };
  if (Boolean(payment) === change.paid) return null;
  if (change.paid && !cost) throw new Error("This fixed cost no longer exists.");
  const before = contribution(month, cost, payment);
  const after = change.paid && cost ? { name: cost.name, cents: cost.cents } : undefined;
  return { value: after ?? null, delta: contribution(month, cost, after) - before };
};

const saveFixed = async (connection: Connection | null, local: FixedPreview, month: string, id: string, change: FixedChange) => {
  const path = paymentsPath(month);
  if (!connection) {
    const cost = local.preview.fixed?.[id] as FixedCost | undefined;
    const payment = local.preview[path]?.[id] as Payment | undefined;
    const mutation = fixedChange(month, cost, payment, change);
    if (!mutation) return payment ?? null;
    const { value, delta } = mutation;
    local.setPreview((current) => updatePreview(current, change.kind === "cost" ? "fixed" : path, id, value));
    if (delta !== 0) local.setFunPreview((current) => {
      const existing = current[month];
      if (existing?.budget?.mode !== "remaining") return current;
      const budget: FunBudget = { mode: "remaining", fixedCents: checkedFixedCents(existing.budget.fixedCents + delta) };
      return { ...current, [month]: { ...existing, budget } };
    });
    return value;
  }

  const cost = doc(userCollection(connection, "fixed"), id);
  const payment = doc(paymentCollection(connection, month), id);
  const budget = monthRef(connection, month);
  const version = fixedVersionRef(connection, month);
  return runTransaction(connection.db, async (transaction) => {
    const [currentCost, currentPayment, currentBudget, currentVersion] = await Promise.all([
      transaction.get(cost), transaction.get(payment), transaction.get(budget), transaction.get(version),
    ]);
    const mutation = fixedChange(month, currentCost.data() as FixedCost | undefined, currentPayment.data() as Payment | undefined, change);
    if (!mutation) return (currentPayment.data() as Payment | undefined) ?? null;
    const { value, delta } = mutation;
    const destination = change.kind === "cost" ? cost : payment;
    const previousBudget = normalizeFunBudget(currentBudget.data());
    if (value === null) transaction.delete(destination);
    else transaction.set(destination, value);
    transaction.set(version, { version: versionOf(currentVersion) + 1 });
    if (previousBudget?.mode === "remaining" && delta !== 0) {
      transaction.set(budget, { mode: "remaining", fixedCents: checkedFixedCents(previousBudget.fixedCents + delta) });
    }
    return value;
  });
};

export const saveFixedCost = (connection: Connection | null, local: FixedPreview, month: string, id: string, cost: FixedCost) =>
  saveFixed(connection, local, month, id, { kind: "cost", value: cost });

export const saveFixedPayment = (connection: Connection | null, local: FixedPreview, month: string, id: string, paid: boolean) =>
  saveFixed(connection, local, month, id, { kind: "payment", paid });
