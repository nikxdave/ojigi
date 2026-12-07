"use client";

import { useState } from "react";
import { splitTag } from "@/lib/parse";

const KIND_STYLE: Record<string, string> = {
  company: "bg-blue-100 text-blue-900 dark:bg-blue-900/50 dark:text-blue-100",
  role: "bg-violet-100 text-violet-900 dark:bg-violet-900/50 dark:text-violet-100",
  seniority: "bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-100",
  city: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-100",
  event: "bg-rose-100 text-rose-900 dark:bg-rose-900/50 dark:text-rose-100",
  custom: "bg-zinc-200 text-zinc-900 dark:bg-zinc-700 dark:text-zinc-100",
};

const KIND_ICON: Record<string, string> = {
  company: "🏢",
  role: "💼",
  seniority: "⭐",
  city: "📍",
  event: "🎟️",
  custom: "#",
};

export function TagChip({
  tag,
  active,
  onClick,
  onRemove,
}: {
  tag: string;
  active?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
}) {
  const { kind, label } = splitTag(tag);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${KIND_STYLE[kind]} ${
        active ? "ring-2 ring-offset-1 ring-zinc-900 dark:ring-white dark:ring-offset-zinc-900" : ""
      } ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick}
    >
      <span aria-hidden>{KIND_ICON[kind]}</span>
      {label}
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${label}`}
          className="ml-0.5 -mr-1 rounded-full px-1 opacity-60 hover:opacity-100"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          ×
        </button>
      )}
    </span>
  );
}

export function TagEditor({
  tags,
  onRemove,
  onAdd,
  suggestions = [],
}: {
  tags: string[];
  onRemove: (tag: string) => void;
  onAdd: (tag: string) => void;
  suggestions?: string[];
}) {
  const [value, setValue] = useState("");
  const add = () => {
    const t = value.trim();
    if (t && !tags.includes(t)) onAdd(t);
    setValue("");
  };
  const matches = value
    ? suggestions.filter((s) => s.toLowerCase().includes(value.toLowerCase()) && !tags.includes(s)).slice(0, 6)
    : [];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {tags.length === 0 && <span className="text-sm text-zinc-500">No tags yet</span>}
        {tags.map((t) => (
          <TagChip key={t} tag={t} onRemove={() => onRemove(t)} />
        ))}
      </div>
      <div className="flex gap-2">
        <input
          className="input flex-1"
          placeholder="Add a tag (e.g. investor, follow up)"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn-secondary" onClick={add}>
          Add
        </button>
      </div>
      {matches.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {matches.map((s) => (
            <TagChip
              key={s}
              tag={s}
              onClick={() => {
                onAdd(s);
                setValue("");
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
