"use client";

import { useId, useState, type ReactNode } from "react";
import { INPUT } from "@/components/orders/fields";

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

/** A search box with a short list of matches under it. Picking one calls `onPick` and clears the box. */
export function Picker<T>({ label, placeholder, options, optionKey, searchText, renderOption, onPick, hint, limit = 6 }: PickerProps<T>) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const q = query.trim().toLowerCase();
  const matches = options.filter((o) => !q || searchText(o).toLowerCase().includes(q));

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">{label}</label>
      <input
        id={id}
        type="search"
        autoComplete="off"
        className={INPUT}
        placeholder={placeholder}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={`${label} matches`} className="mt-1 max-h-72 overflow-y-auto rounded-lg border border-blush-deep bg-white">
          {matches.slice(0, limit).map((o) => (
            <li key={optionKey(o)} role="option" aria-selected="false">
              <button
                type="button"
                className="block w-full border-b border-blush-deep/70 px-3 py-2 text-left text-sm last:border-b-0 hover:bg-blush"
                // Keep focus in the box until the click lands, so the list does not close first.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onPick(o); setQuery(""); setOpen(false); }}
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
