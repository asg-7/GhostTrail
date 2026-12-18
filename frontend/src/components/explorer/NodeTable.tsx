"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, Search } from "lucide-react";
import { NON_ROOT_BUCKETS } from "@/lib/colors";
import type { CertNode } from "@/lib/types";

interface NodeTableProps {
  nodes: CertNode[];
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
}

type SortField = "fqdn" | "bucket" | "first_seen" | "last_not_after" | "cert_count" | "status";

const BUCKET_MAP = Object.fromEntries(NON_ROOT_BUCKETS.map((b) => [b.key, b]));

export function NodeTable({ nodes, selectedNodeId, onSelectNode }: NodeTableProps) {
  const [query, setQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("first_seen");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? nodes.filter(
          (n) =>
            n.fqdn.toLowerCase().includes(q) ||
            n.bucket.toLowerCase().includes(q) ||
            n.issuers.some((iss) => iss.toLowerCase().includes(q)),
        )
      : [...nodes];

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === "cert_count") {
        cmp = a.cert_count - b.cert_count;
      } else {
        cmp = String(a[sortField]).localeCompare(String(b[sortField]));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [nodes, query, sortField, sortDir]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  return (
    <div className="flex h-full flex-col bg-[var(--surface)]">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2 focus-within:ring-1 focus-within:ring-[var(--signal)]">
        <Search className="h-4 w-4 text-[var(--text-dim)]" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter visible subdomains..."
          aria-label="Filter visible subdomains"
          className="w-full rounded-[var(--radius-control)] bg-transparent px-1 py-0.5 font-mono text-xs text-[var(--text)] placeholder:text-[var(--text-dim)]/60"
        />
        <span className="font-mono text-xs text-[var(--text-dim)] shrink-0">
          {filtered.length} rows
        </span>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--surface-2)] text-[var(--text-dim)]">
            <tr>
              {(
                [
                  ["fqdn", "Subdomain"],
                  ["bucket", "Category"],
                  ["first_seen", "First seen"],
                  ["last_not_after", "Latest cert end"],
                  ["cert_count", "Certs"],
                  ["status", "Status"],
                ] as [SortField, string][]
              ).map(([field, label]) => (
                <th key={field} scope="col" className="border-b border-[var(--border)] px-3 py-2 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleSort(field)}
                    className="inline-flex items-center gap-1 hover:text-[var(--text)] cursor-pointer"
                  >
                    <span>{label}</span>
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((node) => {
              const selected = node.id === selectedNodeId;
              const meta = node.bucket === "root" ? null : BUCKET_MAP[node.bucket];
              return (
                <tr
                  key={node.id}
                  aria-selected={selected}
                  className={`border-b border-[var(--border)]/60 transition-colors hover:bg-[var(--surface-2)] ${
                    selected ? "bg-[var(--signal)]/10" : ""
                  }`}
                >
                  <td className="px-3 py-2 font-mono text-[var(--text)]">
                    <button
                      type="button"
                      onClick={() => onSelectNode(node.id)}
                      className="w-full text-left font-mono text-[var(--text)] hover:text-[var(--signal)] cursor-pointer"
                    >
                      {node.fqdn}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    {node.bucket === "root" ? (
                      <span className="inline-flex items-center gap-1.5 font-mono text-[var(--bucket-root)]">
                        [R] Root
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-mono text-[var(--bg)]"
                          style={{ backgroundColor: meta?.cssVar }}
                          aria-hidden="true"
                        >
                          {meta?.shortBadge}
                        </span>
                        <span className="text-[var(--text-dim)]">{meta?.label}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-[var(--relic)]">{node.first_seen}</td>
                  <td className="px-3 py-2 font-mono text-[var(--text-dim)]">{node.last_not_after}</td>
                  <td className="px-3 py-2 font-mono text-[var(--text)]">{node.cert_count}</td>
                  <td className="px-3 py-2 font-mono text-[var(--text-dim)]">{node.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
