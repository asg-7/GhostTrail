"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg)] px-4 text-center">
      <p className="font-mono text-sm text-[var(--danger)]">Trace interrupted</p>
      <h1 className="mt-2 text-2xl font-semibold text-[var(--text)]">
        Could not render this domain view
      </h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-dim)]">
        A client error interrupted rendering ({error.message || "network or state mismatch"}). Retry
        the trace or return to search a different domain.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button variant="primary" onClick={() => reset()}>
          Retry trace
        </Button>
        <Link href="/">
          <Button variant="secondary">Return to search</Button>
        </Link>
      </div>
    </div>
  );
}
