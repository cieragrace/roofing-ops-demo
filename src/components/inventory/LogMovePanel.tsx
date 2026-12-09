"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Field } from "@/components/estimating/fields";
import { ChoiceField, INPUT } from "@/components/orders/fields";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DEMO_TODAY } from "@/data/types";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getInventory, getJobNetPulled, getJobs, type InventoryItemRow } from "@/lib/db/queries";
import { useDemoStore } from "@/store/demo-store";
import { Picker } from "./Picker";
import { Stepper } from "./Stepper";

type Direction = "pull" | "return";
interface Line { itemId: string; qty: number }
interface Done { type: Direction; jobId: string; jobNumber: string; items: number; units: number }

const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Log a pull (warehouse to job) or a return (job to warehouse): job, items with quantities, date. */
export function LogMovePanel({ initialJobId, onClose }: { initialJobId: string | null; onClose: () => void }) {
  const uid = useId();
  const { logInventoryMove } = useDemoStore();
  const jobs = useQuery((db) => getJobs(db), []);
  const items = useQuery(getInventory, []);
  const byId = new Map(items.map((i) => [i.itemId, i]));

  const [direction, setDirection] = useState<Direction>("pull");
  const [jobId, setJobId] = useState<string | null>(initialJobId);
  const [lines, setLines] = useState<Line[]>([]);
  const [date, setDate] = useState<string>(DEMO_TODAY);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const job = jobs.find((j) => j.id === jobId);
  // What the chosen job has pulled and not yet returned: the most it can send back, per item.
  const pulled = useQuery((db) => new Map((jobId ? getJobNetPulled(db, jobId) : []).map((r) => [r.itemId, r.qty])), [jobId]);
  const maxFor = (i: InventoryItemRow | undefined) => (direction === "pull" ? (i?.onHand ?? 0) : i ? (pulled.get(i.itemId) ?? 0) : 0);
  const over = lines.filter((l) => l.qty > maxFor(byId.get(l.itemId)));
  const problem = !job
    ? "Choose a job."
    : lines.length === 0
      ? "Add at least one item."
      : over.length
        ? direction === "pull" ? "A quantity is more than the stock on hand." : "A quantity is more than this job has left to return."
        : !isIsoDate(date) ? "Enter a date." : date > DEMO_TODAY ? "The date cannot be in the future." : null;

  const addItem = (item: InventoryItemRow) => {
    setDone(null);
    setError(null);
    setLines((ls) => (ls.some((l) => l.itemId === item.itemId) ? ls.map((l) => (l.itemId === item.itemId ? { ...l, qty: Math.min(maxFor(item), l.qty + 1) } : l)) : [...ls, { itemId: item.itemId, qty: 1 }]));
  };

  const submit = () => {
    if (problem || !job) return setError(problem);
    try {
      logInventoryMove({ type: direction, jobId: job.id, movedOn: date, note, lines });
      setDone({ type: direction, jobId: job.id, jobNumber: job.number, items: lines.length, units: lines.reduce((n, l) => n + l.qty, 0) });
      setLines([]);
      setNote("");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The move could not be saved.");
    }
  };

  const available = items.filter((i) => maxFor(i) > 0);

  return (
    <Card id="log-move" title="Log a move" className="mb-6 scroll-mt-20" action={<Button variant="secondary" size="sm" onClick={onClose}>Close</Button>}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <ChoiceField
          legend="Direction"
          value={direction}
          onChange={(d) => { setDirection(d); setError(null); setDone(null); }}
          options={[{ value: "pull", label: "Warehouse → job" }, { value: "return", label: "Job → warehouse" }]}
          hint={direction === "pull" ? "Material leaves the warehouse for a job. Stock goes down." : "Unused material comes back from a job. Stock goes up."}
        />

        {job ? (
          <div>
            <p className="mb-1 text-sm font-medium text-ink">Job</p>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-blush-deep bg-blush px-3 py-2.5 text-sm">
              <p className="min-w-0">
                <span className="font-semibold text-ink">{job.number}</span> · {job.customer}
                <span className="block text-ink-soft sm:inline sm:before:content-['_·_']">{job.address}, {job.town}</span>
              </p>
              <button type="button" className="font-medium text-wine hover:underline" onClick={() => setJobId(null)}>Change job</button>
            </div>
          </div>
        ) : (
          <Picker
            label="Job"
            placeholder="Search by job number, customer or address"
            options={jobs}
            optionKey={(j) => j.id}
            searchText={(j) => `${j.number} ${j.customer} ${j.address} ${j.town}`}
            renderOption={(j) => (
              <>
                <span className="font-medium text-ink">{j.number}</span> · {j.customer}
                <span className="block text-xs text-ink-soft">{j.address}, {j.town}</span>
              </>
            )}
            onPick={(j) => { setJobId(j.id); setError(null); setDone(null); }}
          />
        )}

        <div>
          <Picker
            label="Items"
            placeholder="Search by item name or SKU, then tap to add"
            options={available}
            optionKey={(i) => i.itemId}
            searchText={(i) => `${i.name} ${i.sku}`}
            renderOption={(i) => (
              <>
                <span className="font-medium text-ink">{i.name}</span>
                <span className="block text-xs text-ink-soft">{i.sku} · {i.onHand} {i.unit} on hand</span>
              </>
            )}
            onPick={addItem}
            hint={direction === "pull" ? "Only items with stock are listed." : job ? "Only items this job has pulled and not yet returned are listed." : "Choose a job to see what it can return."}
          />
          {lines.length > 0 && (
            <ul className="mt-3 divide-y divide-blush-deep/70 rounded-lg border border-blush-deep bg-white" aria-label="Items in this move">
              {lines.map((l) => {
                const item = byId.get(l.itemId);
                const max = maxFor(item);
                const tooMany = l.qty > max;
                const unit = item?.unit ?? "";
                return (
                  <li key={l.itemId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2.5">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="text-sm font-medium text-ink">{item?.name}</p>
                      <p className={tooMany ? "text-xs text-wine" : "text-xs text-ink-soft"}>
                        {direction === "pull"
                          ? tooMany ? `Only ${max} on hand` : `${max} ${unit} on hand`
                          : tooMany
                            ? max ? `Only ${max} ${unit} left to return for this job` : "Not pulled to this job, so it cannot be returned"
                            : `${max} ${unit} pulled to this job, not yet returned`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Stepper value={l.qty} max={Math.max(1, max)} label={`quantity of ${item?.name}`} onChange={(qty) => setLines((ls) => ls.map((x) => (x.itemId === l.itemId ? { ...x, qty } : x)))} />
                      <button type="button" className="text-sm font-medium text-wine hover:underline" aria-label={`Remove ${item?.name}`} onClick={() => setLines((ls) => ls.filter((x) => x.itemId !== l.itemId))}>
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Field label="Date">
            {(id) => <input id={id} type="date" className={INPUT} value={date} max={DEMO_TODAY} onChange={(e) => setDate(e.target.value)} />}
          </Field>
          <Field label="Note (optional)">
            {(id) => <input id={id} type="text" className={INPUT} value={note} maxLength={120} placeholder="For example, leftover from the tear-off" onChange={(e) => setNote(e.target.value)} />}
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!!problem}>{direction === "pull" ? "Log pull to job" : "Log return to warehouse"}</Button>
          <p id={`${uid}-msg`} role="status" className={error ? "text-sm text-wine" : "text-sm text-ink-soft"}>
            {error ?? (done ? (
              <>
                Logged {done.type === "pull" ? "a pull" : "a return"} of {done.units} {done.units === 1 ? "unit" : "units"} ({done.items} {done.items === 1 ? "item" : "items"}) for {done.jobNumber}.{" "}
                <Link href={`/jobs/${done.jobId}/`} className="font-medium text-wine hover:underline">Open the job</Link>
              </>
            ) : problem)}
          </p>
        </div>
      </form>
    </Card>
  );
}
