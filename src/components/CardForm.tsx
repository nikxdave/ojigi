"use client";

import type { CardFields } from "@/lib/types";

const FIELDS: { key: keyof CardFields; label: string; type?: string; multiline?: boolean }[] = [
  { key: "name", label: "Name" },
  { key: "title", label: "Title / role" },
  { key: "company", label: "Company" },
  { key: "email", label: "Email", type: "email" },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "website", label: "Website", type: "url" },
  { key: "address", label: "Address", multiline: true },
  { key: "notes", label: "Notes", multiline: true },
];

export function CardForm({ value, onChange }: { value: CardFields; onChange: (v: CardFields) => void }) {
  return (
    <div className="space-y-3">
      {FIELDS.map((f) => (
        <label key={f.key} className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-500">{f.label}</span>
          {f.multiline ? (
            <textarea
              className="input min-h-16"
              value={value[f.key]}
              onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
            />
          ) : (
            <input
              className="input"
              type={f.type === "url" ? "text" : f.type ?? "text"}
              inputMode={f.type === "email" ? "email" : f.type === "tel" ? "tel" : f.type === "url" ? "url" : undefined}
              autoCapitalize={f.type ? "off" : "words"}
              value={value[f.key]}
              onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
            />
          )}
        </label>
      ))}
    </div>
  );
}
