import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: "neutral" | "signal" | "relic" | "warn" | "danger";
  children: ReactNode;
}

const TONE_CLASSES = {
  neutral: "bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]",
  signal: "bg-[var(--signal)]/12 border-[var(--signal)]/40 text-[var(--signal)]",
  relic: "bg-[var(--relic)]/12 border-[var(--relic)]/40 text-[var(--relic)]",
  warn: "bg-[var(--warn)]/12 border-[var(--warn)]/40 text-[var(--warn)]",
  danger: "bg-[var(--danger)]/12 border-[var(--danger)]/40 text-[var(--danger)]",
};

export function Chip({
  active = false,
  tone = "neutral",
  className = "",
  children,
  onClick,
  ...props
}: ChipProps) {
  const activeStyle = active
    ? "bg-[var(--signal)]/15 border-[var(--signal)] text-[var(--text)]"
    : TONE_CLASSES[tone];

  if (!onClick) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border rounded-[var(--radius-pill)] ${activeStyle} ${className}`}
      >
        {children}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 min-h-8 px-3 py-1 text-xs font-medium border rounded-[var(--radius-pill)] transition-colors duration-[var(--dur-hover)] cursor-pointer ${activeStyle} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
