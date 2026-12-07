"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { listCards, matchesQuery, signedUrls } from "@/lib/cards";
import { downloadCsv } from "@/lib/export";
import { splitTag } from "@/lib/parse";
import type { Card } from "@/lib/types";
import { TagChip } from "./Tags";

const GROUPS: { kind: string; label: string }[] = [
  { kind: "city", label: "Where scanned" },
  { kind: "event", label: "Event" },
  { kind: "company", label: "Company" },
  { kind: "role", label: "Role" },
  { kind: "seniority", label: "Seniority" },
  { kind: "custom", label: "Your tags" },
];

export function Library() {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    listCards()
      .then(async (cs) => {
        setCards(cs);
        setThumbs(await signedUrls(cs.map((c) => c.front_path)));
      })
      .catch((e) => setError(e.message));
  }, []);

  const facets = useMemo(() => {
    const counts = new Map<string, number>();
    cards?.forEach((c) => c.tags.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
    return GROUPS.map((g) => ({
      ...g,
      tags: [...counts.entries()]
        .filter(([t]) => splitTag(t).kind === g.kind)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([t]) => t),
    })).filter((g) => g.tags.length > 0);
  }, [cards]);

  const visible = useMemo(
    () => (cards ?? []).filter((c) => selected.every((t) => c.tags.includes(t)) && matchesQuery(c, query)),
    [cards, selected, query],
  );

  const toggle = (t: string) => setSelected((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]));

  if (error) return <p className="panel text-sm text-red-600">Could not load cards: {error}</p>;
  if (!cards) return <p className="py-10 text-center text-sm text-zinc-500">Loading cards…</p>;

  if (cards.length === 0) {
    return (
      <div className="panel mt-6 space-y-3 text-center">
        <p className="text-4xl">📇</p>
        <h2 className="text-lg font-semibold">No cards yet</h2>
        <p className="text-sm text-zinc-500">Scan your first business card. Front and back, tagged with where you met.</p>
        <Link href="/scan" className="btn-primary inline-block">
          Scan a card
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-10 -mx-4 space-y-2 bg-background/95 px-4 pb-2 pt-1 backdrop-blur">
        <div className="flex gap-2">
          <input
            className="input flex-1"
            type="search"
            placeholder="Search name, company, city, tag…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            className={`btn-secondary ${selected.length ? "ring-2 ring-zinc-900 dark:ring-white" : ""}`}
            onClick={() => setShowFilters((v) => !v)}
          >
            Filters{selected.length ? ` (${selected.length})` : ""}
          </button>
        </div>
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {selected.map((t) => (
              <TagChip key={t} tag={t} active onRemove={() => toggle(t)} />
            ))}
            <button className="text-xs text-zinc-500 underline" onClick={() => setSelected([])}>
              Clear
            </button>
          </div>
        )}
      </div>

      {showFilters && (
        <div className="panel space-y-3">
          {facets.map((g) => (
            <div key={g.kind}>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">{g.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {g.tags.map((t) => (
                  <TagChip key={t} tag={t} active={selected.includes(t)} onClick={() => toggle(t)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-sm text-zinc-500">
        <span>
          {visible.length} of {cards.length} cards
        </span>
        <button className="underline" onClick={() => downloadCsv(visible)}>
          Export CSV
        </button>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2">
        {visible.map((c) => (
          <li key={c.id}>
            <Link href={`/cards/${c.id}`} className="panel flex gap-3 p-3 transition hover:shadow-md">
              <div className="h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-200 dark:bg-zinc-800">
                {c.front_path && thumbs[c.front_path] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbs[c.front_path]} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.name || c.company || "Unnamed card"}</p>
                <p className="truncate text-sm text-zinc-500">{[c.title, c.company].filter(Boolean).join(" · ")}</p>
                <p className="truncate text-xs text-zinc-400">
                  {[c.city, new Date(c.scanned_at).toLocaleDateString()].filter(Boolean).join(" · ")}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {visible.length === 0 && <p className="py-6 text-center text-sm text-zinc-500">No cards match.</p>}
    </div>
  );
}
