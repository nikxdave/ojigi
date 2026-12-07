import type { Card } from "./types";

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const vEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (m) => `\\${m}`);

export function toVCard(c: Card): string {
  const parts = c.name.trim().split(/\s+/);
  const last = parts.length > 1 ? parts.pop()! : "";
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${vEscape(last)};${vEscape(parts.join(" "))};;;`,
    `FN:${vEscape(c.name || c.company)}`,
    c.company && `ORG:${vEscape(c.company)}`,
    c.title && `TITLE:${vEscape(c.title)}`,
    c.phone && `TEL;TYPE=CELL:${c.phone}`,
    c.email && `EMAIL;TYPE=INTERNET:${c.email}`,
    c.website && `URL:${c.website}`,
    c.address && `ADR;TYPE=WORK:;;${vEscape(c.address)};;;;`,
    c.notes && `NOTE:${vEscape(c.notes)}`,
    "END:VCARD",
  ].filter(Boolean);
  return lines.join("\r\n");
}

export function downloadVCard(c: Card) {
  download(`${(c.name || c.company || "contact").replace(/[^\w-]+/g, "_")}.vcf`, toVCard(c), "text/vcard");
}

export function downloadCsv(cards: Card[]) {
  const cols = ["name", "title", "company", "email", "phone", "website", "address", "city", "country", "tags", "notes", "scanned_at"] as const;
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = cards.map((c) => cols.map((k) => esc(k === "tags" ? c.tags.join("; ") : c[k])).join(","));
  download("business-cards.csv", [cols.join(","), ...rows].join("\n"), "text/csv");
}
