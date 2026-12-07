import { BUCKET, supabase } from "./supabase";
import type { Card } from "./types";

export async function listCards(): Promise<Card[]> {
  const { data, error } = await supabase().from("cards").select("*").order("scanned_at", { ascending: false });
  if (error) throw error;
  return data as Card[];
}

export async function getCard(id: string): Promise<Card | null> {
  const { data, error } = await supabase().from("cards").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Card | null;
}

/** Signed URLs (valid 1 hour) for private card photos, keyed by storage path. */
export async function signedUrls(paths: (string | null)[]): Promise<Record<string, string>> {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length === 0) return {};
  const { data, error } = await supabase().storage.from(BUCKET).createSignedUrls(list, 3600);
  if (error) throw error;
  const out: Record<string, string> = {};
  data.forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}

export async function uploadImage(path: string, blob: Blob) {
  const { error } = await supabase().storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: true });
  if (error) throw error;
}

export async function deleteCard(card: Card) {
  const paths = [card.front_path, card.back_path].filter((p): p is string => Boolean(p));
  if (paths.length) await supabase().storage.from(BUCKET).remove(paths);
  const { error } = await supabase().from("cards").delete().eq("id", card.id);
  if (error) throw error;
}

/** Case-insensitive match on every word of the query against the card's text and tags. */
export function matchesQuery(card: Card, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [
    card.name, card.title, card.company, card.email, card.phone, card.website,
    card.address, card.notes, card.city, card.country, card.raw_text, ...card.tags,
  ].join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}
