"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { INPUT } from "@/components/orders/fields";
import { cn } from "@/lib/cn";

interface PickerProps<T> {
  label: string;
  placeholder: string;
  options: T[];
  optionKey: (o: T) => string;
  /** What the search box matches against. */
  searchText: (o: T) => string;
  renderOption: (o: T) => ReactNode;
  onPick: (o: T) => void;
  hint?: string;
  /** How many matches to list at once. */
  limit?: number;
}

/**
 * A search box with a short list of matches under it. Picking one calls `onPick` and clears the box.
 * Keyboard: the arrow keys move the highlighted match, Enter picks it (and never submits the
 * surrounding form), Escape closes the list. The list stays open while focus is anywhere inside.
 */
export function Picker<T>({ label, placeholder, options, optionKey, searchText, renderOption, onPick, hint, limit = 6 }: PickerProps<T>) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = query.trim().toLowerCase();
  const matches = options.filter((o) => !q || searchText(o).toLowerCase().includes(q));
  const shown = matches.slice(0, limit);
  const current = Math.min(active, shown.length - 1);
  const optionId = (i: number) => `${id}-opt-${i}`;

  const pick = (o: T) => {
    onPick(o);
    setQuery("");
    setActive(0);
    // Focus goes back to the box (the picked button is about to leave the page), then the list closes.
    inputRef.current?.focus();
    setOpen(false);
  };

  const move = (to: number) => {
    const next = Math.max(0, Math.min(shown.length - 1, to));
    setOpen(true);
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      // Enter belongs to the list: without this it would submit the form the picker sits in.
      e.preventDefault();
      if (open && shown[current]) pick(shown[current]);
      else setOpen(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      move(open ? current + 1 : current);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(current - 1);
    } else if (e.key === "Escape" && open) {
      setOpen(false);
    }
  };

  return (
    <div
      onBlur={(e) => {
        // Close when focus leaves the picker, not when it moves from the box to a match.
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">{label}</label>
      <input
        ref={inputRef}
        id={id}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && shown[current] ? optionId(current) : undefined}
        autoComplete="off"
        className={INPUT}
        placeholder={placeholder}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={`${label} matches`} className="mt-1 max-h-72 overflow-y-auto rounded-lg border border-blush-deep bg-white">
          {shown.map((o, i) => (
            <li key={optionKey(o)} id={optionId(i)} role="option" aria-selected={i === current}>
              <button
                type="button"
                className={cn("block w-full border-b border-blush-deep/70 px-3 py-2 text-left text-sm last:border-b-0 hover:bg-blush", i === current && "bg-blush")}
                // Keep focus in the box until the click lands, so the list does not close first.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(o)}
              >
                {renderOption(o)}
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="px-3 py-2 text-sm text-ink-soft">No matches.</li>}
          {matches.length > limit && <li className="px-3 py-2 text-xs text-ink-soft">{matches.length - limit} more. Keep typing to narrow the list.</li>}
        </ul>
      )}
    </div>
  );
}
