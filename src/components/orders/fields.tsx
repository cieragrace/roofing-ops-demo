"use client";

import { useState } from "react";
import { Field } from "@/components/estimating/fields";
import { cn } from "@/lib/cn";

export const INPUT =
  "min-h-11 w-full min-w-0 max-w-full rounded-lg border border-blush-deep bg-white px-3 text-ink placeholder:text-ink-soft focus:border-wine disabled:bg-blush disabled:text-ink-soft";

/**
 * A number box that is easy to type in: the text stays as typed while the box
 * has focus (so it can be emptied and retyped), and the value passed up is
 * always a finite number between `min` and `max`. A typed number outside that
 * range is replaced in the box by the limit that was used, so the box never
 * shows a number the form did not take.
 */
export function NumberInput({
  id, value, onChange, min = 0, max, step = 1, className, ariaLabel,
}: {
  id?: string; value: number; onChange: (n: number) => void; min?: number; max: number; step?: number; className?: string; ariaLabel?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      id={id}
      type="number"
      inputMode={step % 1 ? "decimal" : "numeric"}
      aria-label={ariaLabel}
      className={className}
      value={draft ?? String(value)}
      min={min}
      max={max}
      step={step}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const n = e.target.valueAsNumber;
        const used = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
        setDraft(Number.isFinite(n) && used !== n ? String(used) : e.target.value);
        onChange(used);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

export function NumberField({
  label, value, onChange, max, step = 1, hint, suffix,
}: {
  label: string; value: number; onChange: (n: number) => void; max: number; step?: number; hint?: string; suffix?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => (
        <div className="relative">
          <NumberInput id={id} value={value} onChange={onChange} max={max} step={step} className={cn(INPUT, "tabular", suffix && "pr-14")} />
          {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-soft">{suffix}</span>}
        </div>
      )}
    </Field>
  );
}

export function TextInputField({
  label, value, onChange, placeholder, hint, disabled, maxLength = 160,
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string; disabled?: boolean; maxLength?: number;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => <input id={id} type="text" className={INPUT} value={value} placeholder={placeholder} disabled={disabled} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

export function TextAreaField({
  label, value, onChange, placeholder, hint, rows = 3, disabled,
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string; rows?: number; disabled?: boolean;
}) {
  return (
    <Field label={label} hint={hint}>
      {(id) => <textarea id={id} rows={rows} maxLength={500} disabled={disabled} className={cn(INPUT, "py-2.5")} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

/** Two-way choice drawn as a pair of buttons. The chosen one is filled wine. */
export function ChoiceField<T extends string>({
  legend, value, onChange, options, hint,
}: {
  legend: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; hint?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1 block text-sm font-medium text-ink">{legend}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border px-3 text-center text-sm font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-wine",
              value === o.value ? "border-wine bg-wine text-cream" : "border-wine/35 bg-cream text-wine hover:bg-blush",
            )}
          >
            <input type="radio" className="sr-only" name={legend} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </fieldset>
  );
}
