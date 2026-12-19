"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { fetchCerts, fetchHeaders, fetchTimeline } from "@/lib/api";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ThinkingOrb, ScanlineFrame } from "@/components/ui/MotionPrimitives";

interface TraceTransitionContextValue {
  isTransitioning: boolean;
  targetDomain: string | null;
  prefetchDomain: (host: string) => void;
  startTraceTransition: (host: string, href?: string) => void;
}

const TraceTransitionContext = createContext<TraceTransitionContextValue | null>(null);

export function useOptionalTraceTransition(): TraceTransitionContextValue | null {
  return useContext(TraceTransitionContext);
}

export function TraceTransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const reducedMotion = useReducedMotion();

  const [targetDomain, setTargetDomain] = useState<string | null>(null);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const navTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const prefetchDomain = useCallback(
    (host: string) => {
      if (!host) return;
      void queryClient.prefetchQuery({
        queryKey: ["certs", host],
        queryFn: () => fetchCerts(host),
        staleTime: 5 * 60 * 1000,
      });
      void queryClient.prefetchQuery({
        queryKey: ["timeline", host],
        queryFn: () => fetchTimeline(host),
        staleTime: 5 * 60 * 1000,
      });
      void queryClient.prefetchQuery({
        queryKey: ["headers", host],
        queryFn: () => fetchHeaders(host),
        staleTime: 5 * 60 * 1000,
      });
    },
    [queryClient],
  );

  const clearTimers = useCallback(() => {
    if (navTimerRef.current) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  /* Fade overlay gracefully once the target Explorer path commits */
  useEffect(() => {
    if (!overlayVisible || !targetDomain) return;
    if (pathname?.startsWith(`/d/${encodeURIComponent(targetDomain)}`) || pathname === `/d/${targetDomain}`) {
      hideTimerRef.current = window.setTimeout(() => {
        setOverlayVisible(false);
        setTargetDomain(null);
      }, 240);
    }
  }, [pathname, overlayVisible, targetDomain]);

  const startTraceTransition = useCallback(
    (host: string, href?: string) => {
      const dest = href || `/d/${encodeURIComponent(host)}`;
      prefetchDomain(host);
      clearTimers();

      if (reducedMotion || typeof window === "undefined") {
        router.push(dest);
        return;
      }

      setTargetDomain(host);
      setOverlayVisible(true);

      navTimerRef.current = window.setTimeout(() => {
        router.push(dest);
      }, 280);

      /* Safety ceiling in case Next router cancels or stays on same route */
      hideTimerRef.current = window.setTimeout(() => {
        setOverlayVisible(false);
        setTargetDomain(null);
      }, 2600);
    },
    [prefetchDomain, clearTimers, reducedMotion, router],
  );

  return (
    <TraceTransitionContext.Provider
      value={{
        isTransitioning: overlayVisible,
        targetDomain,
        prefetchDomain,
        startTraceTransition,
      }}
    >
      {children}

      {overlayVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#030305]/96 backdrop-blur-md gt2-graphite-grain transition-opacity duration-300"
        >
          <div className="w-full max-w-sm px-6">
            <ScanlineFrame tone="cyan" height={12} className="mb-8" />
            <div className="flex flex-col items-center justify-center py-4">
              <ThinkingOrb
                size={136}
                tone="cyan"
                label={`TRACING ${targetDomain ?? ""}`}
                sublabel="Querying public CT logs, Wayback CDX & DNS"
              />
            </div>
            <ScanlineFrame tone="cyan" height={12} className="mt-8" />
          </div>
        </div>
      )}
    </TraceTransitionContext.Provider>
  );
}
