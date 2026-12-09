"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { perUnitLabel } from "./bid";

const INPUT =
  "min-h-11 w-full min-w-0 max-w-full truncate rounded-lg border border-blush-deep bg-white px-3 text-ink tabular placeholder:text-ink-soft focus:border-wine";

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}

export function NumberField({
  label, value, onChange, min = 0, max, step = 1, hint, suffix,
}: {
  label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; hint?: string; suffix?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <div className="relative">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            className={cn(INPUT, suffix && "pr-12")}
            value={Number.isFinite(value) ? value : ""}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const n = e.target.valueAsNumber;
              onChange(Number.isNaN(n) ? 0 : Math.min(max ?? Infinity, Math.max(min, n)));
            }}
          />
          {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-soft">{suffix}</span>}
        </div>
      )}
    </Field>
  );
}

export function SelectField({
  label, value, onChange, options, hint,
}: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <select id={id} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function TextField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <Field label={label}>
      {(id) => <input id={id} type="text" className={cn(INPUT, "tabular-nums")} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

/** A row with a minus button, a number box and a plus button. */
export function Stepper({
  label, unit, price, value, onChange, step = 1, max = 999,
}: {
  label: string; unit: string; price?: string; value: number; onChange: (n: number) => void; step?: number; max?: number;
}) {
  const id = useId();
  const set = (n: number) => onChange(Math.min(max, Math.max(0, Math.round(n * 100) / 100)));
  const btn = "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-wine/35 bg-cream text-lg text-wine hover:bg-blush disabled:opacity-40";
  return (
    <div className="flex items-center justify-between gap-3 border-b border-blush-deep/70 py-2.5 last:border-b-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
        <p className="text-xs text-ink-soft">{price ? perUnitLabel(price, unit) : unit}</p>
      </div>
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} aria-label={`Decrease ${label}`} disabled={value <= 0} onClick={() => set(value - step)}>−</button>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={value}
          onChange={(e) => set(Number.isNaN(e.target.valueAsNumber) ? 0 : e.target.valueAsNumber)}
          className="tabular h-11 w-16 rounded-lg border border-blush-deep bg-white text-center text-ink focus:border-wine"
        />
        <button type="button" className={btn} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => set(value + step)}>+</button>
      </div>
    </div>
  );
}
