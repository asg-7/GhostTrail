"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

export default function AppTemplate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="gt2-route-enter min-h-screen">
      {children}
    </div>
  );
}
