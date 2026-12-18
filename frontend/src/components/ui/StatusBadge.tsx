import type { PageState } from "@/lib/types";

interface StatusBadgeProps {
  state: PageState | "unchecked";
  location?: string | null;
}

export function StatusBadge({ state, location }: StatusBadgeProps) {
  const styles: Record<PageState | "unchecked", { label: string; cls: string }> = {
    gone: {
      label: "Gone 404",
      cls: "bg-[var(--danger)]/12 text-[var(--danger)] border-[var(--danger)]/35",
    },
    redirected: {
      label: location ? `Redirects → ${location}` : "Redirected",
      cls: "bg-[var(--relic)]/12 text-[var(--relic)] border-[var(--relic)]/35",
    },
    alive: {
      label: "Alive",
      cls: "bg-[var(--bucket-customer)]/12 text-[var(--bucket-customer)] border-[var(--bucket-customer)]/35",
    },
    blocked: {
      label: "Blocked",
      cls: "bg-[var(--warn)]/12 text-[var(--warn)] border-[var(--warn)]/35",
    },
    error: {
      label: "Unknown",
      cls: "bg-[var(--surface-2)] text-[var(--text-dim)] border-[var(--border)]",
    },
    unchecked: {
      label: "Unchecked",
      cls: "bg-[var(--surface-2)] text-[var(--text-dim)] border-[var(--border)]",
    },
  };

  const info = styles[state];
  return (
    <span
      className={`inline-flex max-w-full items-center truncate px-2.5 py-0.5 text-xs font-mono border rounded-[var(--radius-pill)] ${info.cls}`}
      title={info.label}
    >
      {info.label}
    </span>
  );
}
