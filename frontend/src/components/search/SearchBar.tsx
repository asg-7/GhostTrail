"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { normalizeClientDomain } from "@/lib/domain";
import { Button } from "@/components/ui/Button";
import { useOptionalTraceTransition } from "@/components/transition/TraceTransitionProvider";

interface SearchBarProps {
  initialValue?: string;
  placeholder?: string;
  buttonLabel?: string;
  autoFocusDesktop?: boolean;
  compact?: boolean;
  onSubmitDomain?: (host: string) => void;
  ariaLabel?: string;
}

export function SearchBar({
  initialValue = "",
  placeholder = "swiggy.com",
  buttonLabel = "Trace it",
  autoFocusDesktop = false,
  compact = false,
  onSubmitDomain,
  ariaLabel = "Public domain",
}: SearchBarProps) {
  const router = useRouter();
  const transition = useOptionalTraceTransition();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setValue(initialValue);
    setError(null);
  }, [initialValue]);

  useEffect(() => {
    if (!autoFocusDesktop || typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    if (window.matchMedia("(min-width: 1024px)").matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [autoFocusDesktop]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = normalizeClientDomain(value);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setError(null);
    if (onSubmitDomain) {
      onSubmitDomain(result.host);
    } else if (transition) {
      transition.startTraceTransition(result.host);
    } else {
      router.push(`/d/${encodeURIComponent(result.host)}`);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <div
        className={`flex items-center gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] transition-colors duration-[var(--dur-hover)] focus-within:border-[var(--signal)] focus-within:ring-2 focus-within:ring-[var(--signal)]/30 ${
          compact ? "p-1" : "p-1.5"
        }`}
      >
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          placeholder={placeholder}
          aria-label={ariaLabel}
          aria-invalid={error ? "true" : undefined}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          data-no-ring="true"
          className={`w-full min-w-0 bg-transparent font-mono text-[var(--text)] placeholder:text-[var(--text-dim)]/60 focus:outline-none ${
            compact ? "h-9 text-sm" : "h-11 text-base"
          }`}
        />
        <Button
          type="submit"
          variant="primary"
          size={compact ? "sm" : "md"}
          className="shrink-0"
        >
          {buttonLabel}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
          {error}
        </p>
      )}
    </form>
  );
}
