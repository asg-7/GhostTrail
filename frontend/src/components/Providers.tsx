"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TraceTransitionProvider } from "@/components/transition/TraceTransitionProvider";
import { ContextCursor } from "@/components/ui/MotionPrimitives";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <TraceTransitionProvider>
        {children}
        <ContextCursor />
      </TraceTransitionProvider>
    </QueryClientProvider>
  );
}
