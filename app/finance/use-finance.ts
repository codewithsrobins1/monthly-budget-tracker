"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { collection, doc, onSnapshot, runTransaction, type Firestore } from "firebase/firestore";
import type { DayEntry } from "../../lib/budget";
import type { Account, Entry, Expense, Profile } from "../../lib/finance";

export type Connection = { db: Firestore; uid: string };
export type PreviewData = Record<string, Record<string, object>>;
type SetPreview = Dispatch<SetStateAction<PreviewData>>;
export type FunMonth = { budget: number | null; days: Record<string, DayEntry> };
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
    ready: true, error: false, retry: () => {},
  };

  return {
    entries: snapshot?.key === key ? snapshot.entries : [],
    ready: snapshot?.key === key && !snapshot.error,
    error: snapshot?.key === key && snapshot.error,
    retry: () => setAttempt((value) => value + 1),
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

export const withFunValue = (current: FunMonth, day: string | null, value: number | DayEntry | null): FunMonth => {
  if (typeof value === "number") return { ...current, budget: value };
  if (!day) return current;
  const days = { ...current.days };
  if (value === null) delete days[day];
  else days[day] = value;
  return { ...current, days };
};

export const useFunMonth = (connection: Connection | null, month: string, preview: FunPreview, enabled = true) => {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; budget?: number | null; days?: FunMonth["days"]; error?: boolean }>();
  const db = connection?.db;
  const uid = connection?.uid;
  const key = uid + ":" + month + ":" + attempt;
  useEffect(() => {
    if (!db || !uid || !enabled) return;
    const ref = monthRef({ db, uid }, month);
    const update = (patch: { budget?: number | null; days?: FunMonth["days"]; error?: boolean }) =>
      setResult((current) => ({ ...(current?.key === key ? current : {}), key, ...patch }));
    const fail = () => update({ error: true });
    const confirmed = (metadata: { fromCache: boolean; hasPendingWrites: boolean }) => !metadata.fromCache && !metadata.hasPendingWrites;
    const stopBudget = onSnapshot(ref, { includeMetadataChanges: true }, (snapshot) => {
      if (confirmed(snapshot.metadata)) update({ budget: snapshot.data()?.cents ?? null });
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
    acknowledge: (before: FunMonth, day: string | null, value: number | DayEntry | null) => setResult((current) => {
      if (current?.key !== key || current.budget === undefined || current.days === undefined) return current;
      if (day) {
        const last = current.days[day];
        if (last?.cents !== before.days[day]?.cents || last?.note !== before.days[day]?.note) return current;
      } else if (before.budget !== current.budget) return current;
      return { ...current, ...withFunValue({ budget: current.budget, days: current.days }, day, value) };
    }),
  };
};

export const saveFun = async (connection: Connection, month: string, day: string | null, value: number | DayEntry | null) => {
  const ref = monthRef(connection, month);
  const target = day ? doc(ref, "days", day) : ref;
  await runTransaction(connection.db, async (transaction) => {
    if (value === null) transaction.delete(target);
    else transaction.set(target, typeof value === "number" ? { cents: value } : value);
  });
};
