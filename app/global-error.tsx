"use client";

import AppError from "./error";
import "./globals.css";

export default function GlobalError() {
  return (
    <html lang="en">
      <head><title>Something went wrong | Budget Tracker</title></head>
      <body><AppError /></body>
    </html>
  );
}
