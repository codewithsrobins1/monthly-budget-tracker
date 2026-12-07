"use client";

import { useRef, useState, type FormEvent } from "react";
import { ReceiptText, WalletCards, type LucideIcon } from "lucide-react";
import { accountTypes, parseAccountBalance, type Account, type AccountType } from "../../lib/finance";
import { DecorativeIcon, accountIcons } from "./finance-icon";

const onboardingIcons = {
  checking: accountIcons.Checking,
  savings: accountIcons.Savings,
  investment: accountIcons.Investments,
  asset: accountIcons["Other assets"],
  credit: accountIcons.Debt,
  loan: ReceiptText,
} satisfies Record<AccountType, LucideIcon>;

export const Onboarding = ({ online, finish, showDemo, signOut }: {
  online: boolean; finish: (records: Account[]) => Promise<void>; showDemo?: () => void; signOut?: () => void;
}) => {
  const [step, setStep] = useState(1);
  const [chosen, setChosen] = useState<AccountType[]>([]);
  const [balances, setBalances] = useState<Partial<Record<AccountType, string>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  const changeStep = (next: number) => {
    setError("");
    setStep(next);
    heading.current?.focus();
  };

  const complete = async (records: Account[]) => {
    if (!online || busy) return;
    setError("");
    setBusy(true);
    try { await finish(records); }
    catch { setError("Couldn’t finish setup. Check your connection and try again."); setBusy(false); }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === 1 && chosen.length) { changeStep(2); return; }
    const accounts: Account[] = [];
    for (const type of chosen) {
      const value = balances[type]?.trim();
      if (!value) continue;
      const cents = parseAccountBalance(value, type);
      if (cents === null) { setError(`Enter a valid opening balance for ${accountTypes[type]}.`); return; }
      accounts.push({ type, name: accountTypes[type], cents });
    }
    void complete(accounts);
  };

  return <main className="onboarding-shell">
    <section className="finance-card setup-card" aria-labelledby="setup-title">
      <header className="setup-heading">
        <p className="brand"><DecorativeIcon icon={WalletCards} />Budget Tracker</p>
        <p className="step-label">Step {step} of 2</p>
        <h1 id="setup-title" tabIndex={-1} ref={heading}>{step === 1 ? "What do you have?" : "Add opening balances"}</h1>
        <p className="muted">{step === 1 ? "Choose the assets and debts you want to track." : "Enter balances for the accounts you want to add now."}</p>
      </header>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <legend className="sr-only">{step === 1 ? "Account types" : "Opening balances in US dollars"}</legend>
          {step === 1 ? <div className="onboarding-choices">
            {(Object.keys(accountTypes) as AccountType[]).map((type) => <label className="choice" key={type}>
              <input type="checkbox" checked={chosen.includes(type)} onChange={(event) => {
                const checked = event.target.checked;
                setChosen((current) => checked ? [...current, type] : current.filter((item) => item !== type));
              }} /><DecorativeIcon icon={onboardingIcons[type]} />{accountTypes[type]}
            </label>)}
          </div> : chosen.map((type) => <div key={type}>
            <label htmlFor={`balance-${type}`}>{accountTypes[type]} <span>(USD)</span></label>
            <input id={`balance-${type}`} inputMode="decimal" placeholder="0.00" value={balances[type] ?? ""} onChange={(event) => {
              const amount = event.target.value;
              setBalances((current) => ({ ...current, [type]: amount }));
            }} />
          </div>)}
          <div className="actions">
            {step === 2 && <button className="button secondary" type="button" onClick={() => changeStep(1)}>Back</button>}
            <button className="button primary" disabled={!online || (step === 1 && !chosen.length)}>{step === 1 ? "Continue" : "Finish setup"}</button>
          </div>
          {step === 1 && <button className="button quiet setup-skip" type="button" disabled={!online} onClick={() => void complete([])}>Skip for now</button>}
        </fieldset>
      </form>
      {!online && <p className="muted" role="status">Reconnect to finish setup.</p>}
      {busy && <p className="muted" role="status">Saving setup…</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {showDemo && <button className="button secondary setup-skip" type="button" disabled={busy} onClick={showDemo}>Explore sample data</button>}
      {signOut && <button className="button secondary sign-out-action setup-skip" type="button" disabled={busy} onClick={signOut}>Sign out</button>}
    </section>
  </main>;
};
