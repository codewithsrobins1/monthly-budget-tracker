"use client";

import RecoveryScreen from "./recovery-screen";

export default function AppError() {
  return (
    <RecoveryScreen
      label="Budget Tracker"
      title="Something went wrong"
      description="We couldn’t load the app. Try reloading the page."
      action={<button className="button primary" onClick={() => window.location.reload()}>Reload app</button>}
    />
  );
}
