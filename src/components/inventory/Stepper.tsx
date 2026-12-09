"use client";

import { NumberInput } from "@/components/orders/fields";
import { cn } from "@/lib/cn";

const BTN = "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-wine/35 bg-cream text-xl leading-none text-wine hover:bg-blush disabled:cursor-not-allowed disabled:opacity-40";

/** A whole-number quantity with minus and plus buttons. The value is always between `min` and `max`. */
export function Stepper({ value, onChange, min = 1, max, label, className }: { value: number; onChange: (n: number) => void; min?: number; max: number; label: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-1.5", className)} role="group" aria-label={label}>
      <button type="button" className={BTN} aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        {"−"}
      </button>
      <NumberInput
        value={value}
        onChange={(n) => onChange(Math.round(n))}
        min={min}
        max={max}
        ariaLabel={label}
        className="tabular h-11 w-16 min-w-0 rounded-lg border border-blush-deep bg-white px-1 text-center text-ink focus:border-wine"
      />
      <button type="button" className={BTN} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </div>
  );
}
