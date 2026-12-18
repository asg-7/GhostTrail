"use client";

import { CheckCircle2, AlertCircle } from "lucide-react";

interface ToastProps {
  message: string | null;
  tone?: "signal" | "danger";
}

export function Toast({ message, tone = "signal" }: ToastProps) {
  if (!message) return null;
  const Icon = tone === "danger" ? AlertCircle : CheckCircle2;
  const color = tone === "danger" ? "text-[var(--danger)] border-[var(--danger)]/40" : "text-[var(--signal)] border-[var(--signal)]/40";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-[var(--radius-control)] border bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] shadow-xl ${color}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
