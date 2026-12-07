"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { deleteCard, getCard, listCards, signedUrls } from "@/lib/cards";
import { downloadVCard } from "@/lib/export";
import { autoTags, splitTag } from "@/lib/parse";
import { supabase } from "@/lib/supabase";
import type { Card, CardFields } from "@/lib/types";
import { CardForm } from "./CardForm";
import { TagChip, TagEditor } from "./Tags";

function pickFields(c: Card): CardFields {
  const { name, title, company, email, phone, website, address, notes } = c;
  return { name, title, company, email, phone, website, address, notes };
}

export function CardDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [card, setCard] = useState<Card | null | undefined>(undefined);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [zoom, setZoom] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [fields, setFields] = useState<CardFields | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [knownTags, setKnownTags] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCard(id)
      .then(async (c) => {
        setCard(c);
        if (c) {
          setTags(c.tags);
          setUrls(await signedUrls([c.front_path, c.back_path]));
        }
      })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error && card === undefined) return <p className="panel text-sm text-red-600">{error}</p>;
  if (card === undefined) return <p className="py-10 text-center text-sm text-zinc-500">Loading…</p>;
  if (card === null)
    return (
      <p className="panel text-sm">
        Card not found. <Link href="/" className="underline">Back to your cards</Link>
      </p>
    );

  async function saveChanges(patch: Partial<Card>) {
    if (!card) return;
    setBusy(true);
    setError(null);
    const { data, error } = await supabase()
      .from("cards")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", card.id)
      .select()
      .single();
    setBusy(false);
    if (error) return setError(error.message);
    setCard(data as Card);
    setTags((data as Card).tags);
    setEditing(false);
  }

  function startEdit() {
    setFields(pickFields(card!));
    setTags(card!.tags);
    listCards()
      .then((cs) => setKnownTags([...new Set(cs.flatMap((c) => c.tags))]))
      .catch(() => {});
    setEditing(true);
  }

  function refreshAutoTags() {
    if (!fields || !card) return;
    const event = tags.find((t) => splitTag(t).kind === "event");
    const manual = tags.filter((t) => splitTag(t).kind === "custom");
    const fresh = autoTags(fields, card.city, event ? splitTag(event).label : "");
    setTags([...new Set([...fresh, ...manual])]);
  }

  const mapUrl =
    card.latitude != null && card.longitude != null
      ? `https://maps.apple.com/?ll=${card.latitude},${card.longitude}&q=${encodeURIComponent(card.city || "Scanned here")}`
      : null;

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-zinc-500">
        ‹ All cards
      </Link>

      <div className="grid grid-cols-2 gap-2">
        {[card.front_path, card.back_path].map((p, i) =>
          p && urls[p] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={urls[p]}
              alt={i === 0 ? "Front of card" : "Back of card"}
              className="aspect-[1.75] w-full cursor-zoom-in rounded-xl object-cover shadow-sm"
              onClick={() => setZoom(urls[p])}
            />
          ) : (
            <div key={i} className="flex aspect-[1.75] items-center justify-center rounded-xl bg-zinc-100 text-xs text-zinc-400 dark:bg-zinc-900">
              {i === 0 ? "No front photo" : "No back photo"}
            </div>
          ),
        )}
      </div>

      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="Card" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

      {!editing ? (
        <>
          <section className="panel space-y-1">
            <h1 className="text-xl font-semibold">{card.name || "Unnamed card"}</h1>
            <p className="text-zinc-600 dark:text-zinc-400">{[card.title, card.company].filter(Boolean).join(" · ")}</p>
            <p className="pt-1 text-xs text-zinc-500">
              Scanned {new Date(card.scanned_at).toLocaleString()}
              {card.city && (
                <>
                  {" in "}
                  {mapUrl ? (
                    <a href={mapUrl} target="_blank" rel="noreferrer" className="underline">
                      {[card.city, card.country].filter(Boolean).join(", ")}
                    </a>
                  ) : (
                    card.city
                  )}
                </>
              )}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {card.tags.map((t) => (
                <TagChip key={t} tag={t} />
              ))}
            </div>
          </section>

          <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {card.phone && (
              <a className="btn-secondary text-center" href={`tel:${card.phone.replace(/[^\d+]/g, "")}`}>
                Call
              </a>
            )}
            {card.email && (
              <a className="btn-secondary text-center" href={`mailto:${card.email}`}>
                Email
              </a>
            )}
            {card.website && (
              <a
                className="btn-secondary text-center"
                href={card.website.startsWith("http") ? card.website : `https://${card.website}`}
                target="_blank"
                rel="noreferrer"
              >
                Website
              </a>
            )}
            <button className="btn-secondary" onClick={() => downloadVCard(card)}>
              Save contact
            </button>
          </section>

          <section className="panel divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
            {(
              [
                ["Email", card.email],
                ["Phone", card.phone],
                ["Website", card.website],
                ["Address", card.address],
                ["Notes", card.notes],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex gap-3 py-2">
                  <span className="w-20 shrink-0 text-zinc-500">{k}</span>
                  <span className="min-w-0 whitespace-pre-wrap break-words">{v}</span>
                </div>
              ))}
          </section>

          <div className="flex gap-2">
            <button className="btn-primary flex-1" onClick={startEdit}>
              Edit
            </button>
            <button
              className="btn-secondary text-red-600"
              disabled={busy}
              onClick={async () => {
                if (!confirm("Delete this card and its photos?")) return;
                setBusy(true);
                try {
                  await deleteCard(card);
                  router.push("/");
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Delete failed");
                  setBusy(false);
                }
              }}
            >
              Delete
            </button>
          </div>

          {card.raw_text && (
            <details className="text-xs text-zinc-500">
              <summary className="cursor-pointer">Text read from the card</summary>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 dark:bg-zinc-900">{card.raw_text}</pre>
            </details>
          )}
        </>
      ) : (
        fields && (
          <div className="space-y-4">
            <section className="panel space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Tags</h2>
                <button type="button" className="text-xs underline" onClick={refreshAutoTags}>
                  Refresh auto-tags
                </button>
              </div>
              <TagEditor
                tags={tags}
                suggestions={knownTags}
                onAdd={(t) => setTags((ts) => [...ts, t])}
                onRemove={(t) => setTags((ts) => ts.filter((x) => x !== t))}
              />
            </section>
            <section className="panel">
              <CardForm value={fields} onChange={setFields} />
            </section>
            <div className="sticky bottom-20 flex gap-2">
              <button className="btn-secondary" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button className="btn-primary flex-1" disabled={busy} onClick={() => saveChanges({ ...fields, tags })}>
                {busy ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}
