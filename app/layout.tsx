import type { Metadata, Viewport } from "next";
import { appearanceFallbackColor } from "../lib/finance-appearance";
import { AppearanceHead } from "./appearance-head";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./finance/finance.css";
import "./finance/expense-plan.css";

export const metadata: Metadata = {
  title: "Budget Tracker",
  description: "Track account balances, recurring bills, discretionary spending, and fun money.",
  appleWebApp: { capable: true, title: "Budget Tracker", statusBarStyle: "default" },
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
};

export const viewport: Viewport = { themeColor: appearanceFallbackColor, viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning>
    <head>
      <AppearanceHead />
    </head>
    <body>{children}</body>
  </html>;
}
