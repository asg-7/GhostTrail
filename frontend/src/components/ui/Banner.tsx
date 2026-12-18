import type { ReactNode } from "react";
import { Button } from "./Button";

interface BannerProps {
  tone?: "error" | "warn" | "relic" | "info";
  message: string;
  retryAfterS?: number;
  onRetry?: () => void;
  action?: ReactNode;
}

export function Banner({
  tone = "error",
  message,
  retryAfterS,
  onRetry,
  action,
}: BannerProps) {
  const toneStyles = {
    error: "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--text)]",
    warn: "border-[var(--warn)]/40 bg-[var(--warn)]/10 text-[var(--text)]",
    relic: "border-[var(--relic)]/40 bg-[var(--relic)]/10 text-[var(--text)]",
    info: "border-[var(--border)] bg-[var(--surface)] text-[var(--text-dim)]",
  }[tone];

  const toneLabel = {
    error: "Error",
    warn: "Warning",
    relic: "Archive",
    info: "Info",
  }[tone];

  const labelColour = {
    error: "text-[var(--danger)]",
    warn: "text-[var(--warn)]",
    relic: "text-[var(--relic)]",
    info: "text-[var(--signal)]",
  }[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border px-3.5 py-2.5 text-sm ${toneStyles}`}
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span className={`shrink-0 pt-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] ${labelColour}`}>
          {toneLabel}
        </span>
        <span className="leading-snug">
          {message}
          {retryAfterS ? ` (Retry after ${retryAfterS}s)` : ""}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
