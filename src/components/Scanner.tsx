"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { uploadImage, listCards } from "@/lib/cards";
import { getPlace, type Place } from "@/lib/geo";
import { resizeImage } from "@/lib/image";
import { readText } from "@/lib/ocr";
import { autoTags, parseCard } from "@/lib/parse";
import { supabase } from "@/lib/supabase";
import { emptyFields, type CardFields } from "@/lib/types";
import { useUser } from "./Auth";
import { CardForm } from "./CardForm";
import { TagEditor } from "./Tags";

type Side = "front" | "back";
type Step = "front" | "back" | "reading" | "review";

const EVENT_KEY = "ojigi:event";

function PhotoPicker({ side, onPick }: { side: Side; onPick: (f: File) => void }) {
  return (
    <div className="space-y-3">
      <label className="flex aspect-[1.75] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 text-center dark:border-zinc-700 dark:bg-zinc-900">
        <span className="text-4xl">📷</span>
        <span className="font-semibold">Take a photo of the {side}</span>
        <span className="text-xs text-zinc-500">Fill the frame with the card, on a plain background</span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPick(f);
            e.target.value = "";
          }}
        />
      </label>
      <label className="block text-center text-sm text-zinc-500 underline">
        or choose from your photos
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPick(f);
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

function mergeFields(front: CardFields, back: CardFields): CardFields {
  const out = { ...front };
  (Object.keys(out) as (keyof CardFields)[]).forEach((k) => {
    if (!out[k] && back[k]) out[k] = back[k];
  });
  return out;
}

export function Scanner() {
  const user = useUser();
  const router = useRouter();
  const [step, setStep] = useState<Step>("front");
  const [images, setImages] = useState<Partial<Record<Side, Blob>>>({});
  const [previews, setPreviews] = useState<Partial<Record<Side, string>>>({});
  const [fields, setFields] = useState<CardFields>(emptyFields);
  const [rawText, setRawText] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [locating, setLocating] = useState(true);
  const [event, setEvent] = useState(() =>
    typeof window === "undefined" ? "" : (localStorage.getItem(EVENT_KEY) ?? ""),
  );
  const [removedAuto, setRemovedAuto] = useState<string[]>([]);
  const [manualTags, setManualTags] = useState<string[]>([]);
  const [knownTags, setKnownTags] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPlace().then((p) => {
      setPlace(p);
      setLocating(false);
    });
    listCards()
      .then((cs) => setKnownTags([...new Set(cs.flatMap((c) => c.tags))]))
      .catch(() => {});
  }, []);

  useEffect(() => () => Object.values(previews).forEach((u) => u && URL.revokeObjectURL(u)), [previews]);

  const autos = useMemo(
    () => autoTags(fields, place?.city, event).filter((t) => !removedAuto.includes(t)),
    [fields, place, event, removedAuto],
  );
  const tags = useMemo(() => [...new Set([...autos, ...manualTags])], [autos, manualTags]);

  async function pick(side: Side, file: File) {
    setError(null);
    try {
      const blob = await resizeImage(file);
      const next = { ...images, [side]: blob };
      setImages(next);
      setPreviews((p) => ({ ...p, [side]: URL.createObjectURL(blob) }));
      if (side === "front") setStep("back");
      else await read(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open that photo");
    }
  }

  async function read(imgs: Partial<Record<Side, Blob>>) {
    setStep("reading");
    try {
      setStatus("Reading the front…");
      const frontText = imgs.front ? await readText(imgs.front) : "";
      let backText = "";
      if (imgs.back) {
        setStatus("Reading the back…");
        backText = await readText(imgs.back);
      }
      setRawText([frontText, backText].filter(Boolean).join("\n---\n"));
      setFields(mergeFields(parseCard(frontText), parseCard(backText)));
    } catch {
      setError("Couldn't read the text automatically. You can type the details in.");
    }
    setStep("review");
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      localStorage.setItem(EVENT_KEY, event);
      const id = crypto.randomUUID();
      const paths: Partial<Record<Side, string>> = {};
      for (const side of ["front", "back"] as Side[]) {
        const blob = images[side];
        if (blob) {
          paths[side] = `${user.id}/${id}-${side}.jpg`;
          await uploadImage(paths[side]!, blob);
        }
      }
      const { error } = await supabase()
        .from("cards")
        .insert({
          id,
          ...fields,
          raw_text: rawText,
          tags,
          front_path: paths.front ?? null,
          back_path: paths.back ?? null,
          latitude: place?.latitude ?? null,
          longitude: place?.longitude ?? null,
          city: place?.city ?? "",
          country: place?.country ?? "",
        });
      if (error) throw error;
      router.push(`/cards/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
      setSaving(false);
    }
  }

  const steps: Step[] = ["front", "back", "review"];
  const current = step === "reading" ? 2 : steps.indexOf(step);

  return (
    <div className="space-y-4">
      <ol className="flex gap-2 text-xs font-medium">
        {["Front", "Back", "Details"].map((s, i) => (
          <li
            key={s}
            className={`flex-1 rounded-full px-3 py-1.5 text-center ${
              i <= current ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "bg-zinc-200 text-zinc-500 dark:bg-zinc-800"
            }`}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}

      {(previews.front || previews.back) && step !== "front" && (
        <div className="grid grid-cols-2 gap-2">
          {(["front", "back"] as Side[]).map((s) =>
            previews[s] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={s} src={previews[s]} alt={`${s} of card`} className="aspect-[1.75] w-full rounded-xl object-cover" />
            ) : (
              <div key={s} className="flex aspect-[1.75] items-center justify-center rounded-xl bg-zinc-100 text-xs text-zinc-400 dark:bg-zinc-900">
                No {s}
              </div>
            ),
          )}
        </div>
      )}

      {step === "front" && <PhotoPicker side="front" onPick={(f) => pick("front", f)} />}

      {step === "back" && (
        <div className="space-y-3">
          <PhotoPicker side="back" onPick={(f) => pick("back", f)} />
          <button className="btn-secondary w-full" onClick={() => read(images)}>
            Skip, the back is blank
          </button>
        </div>
      )}

      {step === "reading" && (
        <div className="panel flex items-center gap-3">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-t-white" />
          <span className="text-sm">{status} The first scan takes a few extra seconds.</span>
        </div>
      )}

      {step === "review" && (
        <div className="space-y-4">
          <section className="panel space-y-3">
            <h2 className="font-semibold">Where you met</h2>
            <p className="text-sm text-zinc-500">
              {locating
                ? "Finding your location…"
                : place
                  ? `📍 ${[place.city, place.country].filter(Boolean).join(", ") || "Location saved"}`
                  : "Location not available. Allow location access in your browser to tag where cards were scanned."}
            </p>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-500">Event (kept for your next scans)</span>
              <input
                className="input"
                placeholder="e.g. Web Summit 2026"
                value={event}
                onChange={(e) => setEvent(e.target.value)}
              />
            </label>
          </section>

          <section className="panel space-y-3">
            <h2 className="font-semibold">Tags</h2>
            <TagEditor
              tags={tags}
              suggestions={knownTags}
              onAdd={(t) => {
                setManualTags((m) => [...m, t]);
                setRemovedAuto((r) => r.filter((x) => x !== t));
              }}
              onRemove={(t) => {
                setManualTags((m) => m.filter((x) => x !== t));
                if (autos.includes(t)) setRemovedAuto((r) => [...r, t]);
              }}
            />
          </section>

          <section className="panel space-y-3">
            <h2 className="font-semibold">Contact details</h2>
            <p className="text-xs text-zinc-500">Check what was read from the card and fix anything that looks off.</p>
            <CardForm value={fields} onChange={setFields} />
          </section>

          <div className="sticky bottom-20 flex gap-2">
            <button
              className="btn-secondary"
              onClick={() => {
                setImages({});
                setPreviews({});
                setFields(emptyFields);
                setManualTags([]);
                setRemovedAuto([]);
                setStep("front");
              }}
            >
              Start over
            </button>
            <button className="btn-primary flex-1" disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Save card"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
