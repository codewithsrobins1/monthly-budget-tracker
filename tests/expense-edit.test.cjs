const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const firestore = {
  collection: (_, ...segments) => segments.join("/"),
  doc: (...segments) => segments.join("/"),
  runTransaction: async (records, execute) => {
    const pending = new Map(records);
    await execute({
      get: async (path) => ({ exists: () => pending.has(path) }),
      update: (path, value) => {
        assert.ok(pending.has(path), "update must target an existing document");
        pending.set(path, value);
      },
      delete: (path) => pending.delete(path),
      set: (path, value) => pending.set(path, value),
    });
    records.clear();
    for (const [path, value] of pending) records.set(path, value);
  },
};
const sourceFile = resolve(__dirname, "../app/finance/use-finance.ts");
const { outputText } = ts.transpileModule(readFileSync(sourceFile, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
});
const exportsFromSource = {};
runInNewContext(outputText, {
  exports: exportsFromSource, Error,
  require: (name) => name === "firebase/firestore" ? firestore : require(name),
});
const { editExpense, ExpenseEditConflict, saveRecord } = exportsFromSource;
const november = "spendingMonths/2026-11/expenses";
const december = "spendingMonths/2026-12/expenses";
const expense = { name: "Groceries", cents: 1000, date: "2026-11-30", note: "" };
const moved = { ...expense, date: "2026-12-01" };
const edit = { ...expense, cents: 1100 };
const recordPath = (month) => "users/test-account/" + month + "/groceries";
const unexpectedPreview = () => assert.fail("Firestore writes should not update preview");

test("a stale edit cannot recreate an expense after it moves to another month", async () => {
  const db = new Map();
  const connection = { db, uid: "test-account" };
  await saveRecord(connection, unexpectedPreview, november, "groceries", expense);
  await editExpense(connection, unexpectedPreview, {}, november, november, "groceries", edit);
  assert.deepEqual(db.get(recordPath(november)), edit);
  await editExpense(connection, unexpectedPreview, {}, november, december, "groceries", moved);
  await assert.rejects(editExpense(connection, unexpectedPreview, {}, november, november, "groceries", edit), ExpenseEditConflict);
  assert.deepEqual([...db], [[recordPath(december), moved]]);
});

test("a move never overwrites an expense already at the destination", async () => {
  const db = new Map([[recordPath(november), expense], [recordPath(december), moved]]);
  const connection = { db, uid: "test-account" };
  await assert.rejects(editExpense(connection, unexpectedPreview, {}, november, december, "groceries", edit), ExpenseEditConflict);
  assert.deepEqual([...db], [[recordPath(november), expense], [recordPath(december), moved]]);
});

test("preview mode rejects an edit to the old month after a move", async () => {
  let preview = { [november]: { groceries: expense } };
  const setPreview = (update) => { preview = update(preview); };
  await editExpense(null, setPreview, preview, november, december, "groceries", moved);
  await assert.rejects(editExpense(null, setPreview, preview, november, november, "groceries", edit), ExpenseEditConflict);
  assert.equal(Object.hasOwn(preview[november], "groceries"), false);
  assert.deepEqual(preview[december].groceries, moved);
});
