import Link from "next/link";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg)] px-4 text-center">
      <p className="font-mono text-sm text-[var(--relic)]">404</p>
      <h1 className="mt-2 text-2xl font-semibold text-[var(--text)]">Trace not found</h1>
      <p className="mt-2 max-w-md text-sm text-[var(--text-dim)]">
        That route does not exist on GhostTrail. Enter a public domain on the home page to trace
        its certificates and archived homepages.
      </p>
      <Link href="/" className="mt-6">
        <Button variant="primary">Back to GhostTrail</Button>
      </Link>
    </div>
  );
}
