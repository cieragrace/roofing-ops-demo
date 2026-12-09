"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventory } from "@/lib/db/queries";
import { formatDateShort, formatNumber } from "@/lib/format";
import { useDemoStore } from "@/store/demo-store";
import { Picker } from "./Picker";
import { Stepper } from "./Stepper";

const MAX_COUNT = 99999;

/** Enter what was counted on the shelf, see the difference from the system, and save it as an adjustment move. */
export function CountPanel({ initialItemId, onClose }: { initialItemId: string | null; onClose: () => void }) {
  const { recordCount } = useDemoStore();
  const items = useQuery(getInventory, []);
  const [itemId, setItemId] = useState<string | null>(initialItemId);
  const [counted, setCounted] = useState<number | null>(() => (initialItemId ? (items.find((i) => i.itemId === initialItemId)?.onHand ?? null) : null));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const item = items.find((i) => i.itemId === itemId);
  const difference = item && counted !== null ? counted - item.onHand : 0;
  const sign = difference > 0 ? "+" : difference < 0 ? "−" : "";

  const pick = (id: string) => {
    setItemId(id);
    setCounted(items.find((i) => i.itemId === id)?.onHand ?? 0);
    setError(null);
    setSaved(null);
  };

  const save = () => {
    if (!item || counted === null) return;
    try {
      const result = recordCount({ itemId: item.itemId, counted });
      setSaved(`Saved. ${item.name} is now ${formatNumber(counted)} ${item.unit} (${result.difference > 0 ? "+" : "−"}${Math.abs(result.difference)} from the old count).`);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The count could not be saved.");
    }
  };

  return (
    <Card id="count-panel" title="Count adjustment" className="mb-6 scroll-mt-20" action={<Button variant="secondary" size="sm" onClick={onClose}>Close</Button>}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {item ? (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-blush-deep bg-blush px-3 py-2.5 text-sm">
            <p className="min-w-0">
              <span className="font-semibold text-ink">{item.name}</span>
              <span className="block text-ink-soft">{item.sku} · {item.location} · last counted {formatDateShort(item.lastCounted)}</span>
            </p>
            <button type="button" className="font-medium text-wine hover:underline" onClick={() => { setItemId(null); setCounted(null); setSaved(null); }}>Change item</button>
          </div>
        ) : (
          <Picker
            label="Item"
            placeholder="Search by item name or SKU"
            options={items}
            optionKey={(i) => i.itemId}
            searchText={(i) => `${i.name} ${i.sku}`}
            renderOption={(i) => (
              <>
                <span className="font-medium text-ink">{i.name}</span>
                <span className="block text-xs text-ink-soft">{i.sku} · {i.onHand} {i.unit} on hand</span>
              </>
            )}
            onPick={(i) => pick(i.itemId)}
          />
        )}

        {item && counted !== null && (
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
            <div>
              <dt className="mb-1 text-sm font-medium text-ink">On hand now</dt>
              <dd className="tabular flex min-h-11 items-center text-2xl font-semibold text-ink">{formatNumber(item.onHand)} <span className="ml-1.5 text-sm font-normal text-ink-soft">{item.unit}</span></dd>
            </div>
            <div>
              <dt className="mb-1 text-sm font-medium text-ink">Counted</dt>
              <dd><Stepper value={counted} min={0} max={MAX_COUNT} label={`counted quantity of ${item.name}`} onChange={(n) => { setCounted(n); setSaved(null); setError(null); }} /></dd>
            </div>
            <div>
              <dt className="mb-1 text-sm font-medium text-ink">Difference</dt>
              <dd data-testid="count-difference" className={`tabular flex min-h-11 items-center text-2xl font-semibold ${difference === 0 ? "text-ink-soft" : difference < 0 ? "text-wine" : "text-sage"}`}>
                {difference === 0 ? "None" : `${sign}${formatNumber(Math.abs(difference))}`}
              </dd>
            </div>
          </dl>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!item || counted === null || difference === 0}>Save adjustment</Button>
          <p role="status" className={error ? "text-sm text-wine" : "text-sm text-ink-soft"}>
            {error ?? saved ?? (item && difference === 0 ? "Change the counted quantity to see the difference." : !item ? "Choose the item you counted." : "This is saved as a count adjustment in the move history.")}
          </p>
        </div>
      </form>
    </Card>
  );
}
