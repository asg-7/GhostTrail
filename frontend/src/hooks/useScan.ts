"use client";

import { useEffect, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { ApiClientError, fetchCerts, fetchHeaders, fetchTimeline } from "@/lib/api";

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  if (error instanceof ApiClientError) {
    return error.status === 502 || error.status === 504;
  }
  return false;
}

function retryDelay(attemptIndex: number): number {
  return attemptIndex === 0 ? 1000 : 3000;
}

export function useScan(host: string) {
  const [certs, timeline, headers] = useQueries({
    queries: [
      {
        queryKey: ["certs", host],
        queryFn: () => fetchCerts(host),
        enabled: Boolean(host),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        retry: shouldRetryQuery,
        retryDelay,
      },
      {
        queryKey: ["timeline", host],
        queryFn: () => fetchTimeline(host),
        enabled: Boolean(host),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        retry: shouldRetryQuery,
        retryDelay,
      },
      {
        queryKey: ["headers", host],
        queryFn: () => fetchHeaders(host),
        enabled: Boolean(host),
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        retry: shouldRetryQuery,
        retryDelay,
      },
    ],
  });

  const anyPending = certs.isPending || timeline.isPending || headers.isPending;
  const allPending = certs.isPending && timeline.isPending && headers.isPending;
  const [coldStart, setColdStart] = useState(false);

  useEffect(() => {
    if (!allPending) {
      setColdStart(false);
      return;
    }
    const timer = setTimeout(() => setColdStart(true), 5000);
    return () => clearTimeout(timer);
  }, [allPending, host]);

  return { certs, timeline, headers, anyPending, coldStart };
}
