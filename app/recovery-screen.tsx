import type { ReactNode } from "react";
import { CalendarDays } from "lucide-react";

export default function RecoveryScreen({ label, title, description, action }: {
  label: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <main className="auth-shell">
      <section className="sign-in recovery" aria-labelledby="recovery-title">
        <div className="recovery-mark"><CalendarDays size={32} aria-hidden="true" /></div>
        <p className="recovery-label">{label}</p>
        <h1 id="recovery-title">{title}</h1>
        <p>{description}</p>
        <div className="recovery-actions">
          {action}
          <a className={`button ${action ? "secondary" : "primary"}`} href="/">Go to Budget Tracker</a>
        </div>
      </section>
    </main>
  );
}
