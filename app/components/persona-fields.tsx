"use client";

import { PERSONA_FIELDS, type PersonaDraft, type PersonaFieldKey } from "@/lib/persona";
import { useT } from "./app-providers";

export function PersonaFields({ draft, onChange }: { draft: PersonaDraft; onChange: (next: PersonaDraft) => void }) {
  const t = useT();
  const update = (key: PersonaFieldKey, value: string) => onChange({ ...draft, [key]: value });
  return (
    <div className="persona-grid">
      {PERSONA_FIELDS.map((field) => (
        <label key={field.key} className={`field${field.wide ? " is-wide" : ""}`}>
          <span className="label">{t(field.vi, field.en)}</span>
          {field.rows
            ? <textarea className="input" rows={field.rows} value={draft[field.key] ?? ""} onChange={(event) => update(field.key, event.target.value)} />
            : <input className="input" value={draft[field.key] ?? ""} onChange={(event) => update(field.key, event.target.value)} />}
        </label>
      ))}
    </div>
  );
}
