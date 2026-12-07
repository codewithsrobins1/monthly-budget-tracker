"use client";

import { useEffect } from "react";
import { applyAppearance, getAppearanceMedia, readAppearance, resolveAppearanceMode } from "../lib/finance-appearance";
import { AppearanceHead } from "./appearance-head";
import AppError from "./error";
import "@fontsource-variable/manrope";
import "./globals.css";
import "./finance/finance.css";

export default function GlobalError() {
  useEffect(() => {
    const value = readAppearance();
    applyAppearance(value, resolveAppearanceMode(value.mode, getAppearanceMedia()?.matches ?? false));
  }, []);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <title>Something went wrong | Budget Tracker</title>
        <AppearanceHead />
      </head>
      <body><AppError /></body>
    </html>
  );
}
