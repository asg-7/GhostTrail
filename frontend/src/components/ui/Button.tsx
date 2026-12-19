"use client";

import { forwardRef, useRef, type ButtonHTMLAttributes, type MouseEvent } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  magnetic?: boolean;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-[var(--signal)] text-[var(--bg)] font-medium hover:brightness-110 border border-transparent",
  secondary:
    "bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)] hover:border-[var(--signal)]/50",
  ghost:
    "bg-transparent text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border border-transparent",
  danger:
    "bg-[var(--danger)]/15 text-[var(--danger)] border border-[var(--danger)]/40 hover:bg-[var(--danger)]/25",
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: "min-h-9 px-3 text-xs rounded-[var(--radius-control)]",
  md: "min-h-11 px-4 text-sm rounded-[var(--radius-control)]",
  lg: "min-h-12 px-5 text-sm rounded-[var(--radius-input)]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "secondary",
      size = "md",
      magnetic,
      className = "",
      type = "button",
      onMouseMove,
      onMouseLeave,
      children,
      ...props
    },
    ref,
  ) => {
    const reducedMotion = useReducedMotion();
    const innerRef = useRef<HTMLSpanElement>(null);
    const enableMagnetic = magnetic ?? variant === "primary";

    function handleMove(e: MouseEvent<HTMLButtonElement>) {
      onMouseMove?.(e);
      if (!enableMagnetic || reducedMotion || typeof window === "undefined") return;
      if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches) {
        return;
      }
      const btn = e.currentTarget;
      const rect = btn.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
      const relY = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
      const tx = Math.max(-5, Math.min(5, relX * 9));
      const ty = Math.max(-4, Math.min(4, relY * 7));
      btn.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
      if (innerRef.current) {
        innerRef.current.style.transform = `translate3d(${(tx * 0.35).toFixed(2)}px, ${(ty * 0.35).toFixed(2)}px, 0)`;
      }
    }

    function handleLeave(e: MouseEvent<HTMLButtonElement>) {
      onMouseLeave?.(e);
      e.currentTarget.style.transform = "";
      if (innerRef.current) {
        innerRef.current.style.transform = "";
      }
    }

    return (
      <button
        ref={ref}
        type={type}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        className={`inline-flex items-center justify-center gap-2 whitespace-nowrap transition-[transform,colors,filter,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...props}
      >
        <span
          ref={innerRef}
          className="inline-flex items-center justify-center gap-2 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
        >
          {children}
        </span>
      </button>
    );
  },
);
Button.displayName = "Button";
