"use client";

import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ClipboardCheck, House, Settings, ShoppingCart, Sparkles, Wallet } from "lucide-react";
import { pageLink, type FinancePage } from "./screens";

export const navigation = [
  { id: "home", title: "Home", short: "Home", icon: House },
  { id: "fixed", title: "Fixed Costs", short: "Fixed", icon: ClipboardCheck },
  { id: "discretionary", title: "Discretionary", short: "Spending", icon: ShoppingCart },
  { id: "fun", title: "Fun Money", short: "Fun", icon: Sparkles },
  { id: "accounts", title: "Accounts", short: "Accounts", icon: Wallet },
  { id: "appearance", title: "Appearance", short: "Appearance", icon: Settings },
] as const;

const spring = { type: "spring", stiffness: 440, damping: 38, mass: 0.7 } as const;

export const Navigation = ({ page }: { page: FinancePage }) => {
  const reduceMotion = useReducedMotion();

  return <LayoutGroup id="finance-navigation">
    <motion.nav aria-label="Main" layoutRoot>
      {navigation.map(({ id, title, short, icon: Icon }) => (
        <a key={id} href={pageLink(id)} aria-label={title} aria-current={page === id ? "page" : undefined}
          className={id === "appearance" ? "nav-link desktop-settings" : "nav-link"}>
          {page === id && id !== "appearance" && (reduceMotion
            ? <span className="nav-indicator" aria-hidden="true" />
            : <motion.span className="nav-indicator" aria-hidden="true" layoutId="active-tab" transition={spring} />)}
          <Icon size={19} strokeWidth={1.7} className="nav-icon" aria-hidden="true" />
          <span className="nav-full">{title}</span>
          <span className="nav-short" aria-hidden="true">{short}</span>
        </a>
      ))}
    </motion.nav>
  </LayoutGroup>;
};
