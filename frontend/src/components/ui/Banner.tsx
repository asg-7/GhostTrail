import type { ReactNode } from "react";
import { AlertTriangle, Info, RefreshCw } from "lucide-react";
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

  const iconColor = {
    error: "text-[var(--danger)]",
    warn: "text-[var(--warn)]",
    relic: "text-[var(--relic)]",
    info: "text-[var(--signal)]",
  }[tone];

  const Icon = tone === "info" || tone === "relic" ? Info : AlertTriangle;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border px-3.5 py-2.5 text-sm ${toneStyles}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
        <span className="leading-snug">
          {message}
          {retryAfterS ? ` (Retry after ${retryAfterS}s)` : ""}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
