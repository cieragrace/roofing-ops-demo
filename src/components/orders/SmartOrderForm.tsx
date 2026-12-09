"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Database } from "sql.js";
import { Field, SelectField } from "@/components/estimating/fields";
import { PageHeader } from "@/components/shell/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SUPPLIER } from "@/data/company";
import { DEMO_TODAY, JOB_TYPE_LABELS, type JobType } from "@/data/types";
import { cn } from "@/lib/cn";
import { useDemoDb, useQuery } from "@/lib/db/DemoDbProvider";
import { getJob, getJobMeasurements, getJobs, getPriceList, type MaterialOrderDraft } from "@/lib/db/queries";
import { addDays, formatDate, formatMoney, formatNumber } from "@/lib/format";
import { orderHref } from "@/lib/selectors";
import {
  buildSmartOrder,
  DRIP_EDGE_COLORS,
  MAX_PITCH,
  MIN_PITCH,
  SHINGLE_COLORS,
  SMART_ORDER_RULES,
  toOrderLines,
  VENT_ITEM_IDS,
  type QtyOverrides,
  type SmartOrderInput,
  type SmartOrderLineKey,
} from "@/lib/smart-order";
import { useDemoStore } from "@/store/demo-store";
import { ChoiceField, INPUT, NumberField, TextAreaField, TextInputField } from "./fields";
import { MaterialOrderPaper, type PaperOrder } from "./MaterialOrderPaper";
import { OrderLinesTable, OrderTotalsList } from "./OrderLinesTable";

interface FormState {
  jobId: string;
  customer: string;
  address: string;
  input: SmartOrderInput;
  redeck: boolean;
  deliveryDate: string;
  instructions: string;
  crewNotes: string;
  notes: string;
  overrides: QtyOverrides;
}

/** A typical 28 square gable roof, so an order without a job still starts with live numbers. */
const EXAMPLE_ROOF: SmartOrderInput = {
  squares: 28,
  pitch: 6,
  ridgeLf: 42,
  hipLf: 0,
  rakesLf: 96,
  eavesLf: 124,
  valleysLf: 24,
  stepFlashingLf: 16,
  pipeBoots: 3,
  ventCount: 6,
  ventItemId: VENT_ITEM_IDS[0],
  dripEdgeColor: DRIP_EDGE_COLORS[0],
  shingleId: "ridgeline-arch",
  shingleColor: SHINGLE_COLORS[0],
  redeckSheets: 0,
  delivery: true,
  taxPct: SMART_ORDER_RULES.defaultTaxPct,
};

const BLANK: FormState = {
  jobId: "",
  customer: "",
  address: "",
  input: EXAMPLE_ROOF,
  redeck: false,
  deliveryDate: addDays(DEMO_TODAY, 3),
  instructions: "",
  crewNotes: "",
  notes: "",
  overrides: {},
};

/** Form state for a job: its address, squares and shingle line, plus the take-off when one is on file. */
function stateFor(db: Database, jobId: string | null): FormState {
  const job = jobId ? getJob(db, jobId) : undefined;
  if (!job) return BLANK;
  const m = getJobMeasurements(db, job.id);
  const base: FormState = { ...BLANK, jobId: job.id, customer: job.customer, address: `${job.address}, ${job.town}, CO` };
  const input: SmartOrderInput = { ...EXAMPLE_ROOF, squares: job.squares, shingleId: job.shingleItemId };
  if (!m) {
    // Repairs have no take-off: keep the squares and start the runs at zero.
    return { ...base, input: { ...input, ridgeLf: 0, hipLf: 0, rakesLf: 0, eavesLf: 0, valleysLf: 0, stepFlashingLf: 0, pipeBoots: 0, ventCount: 0 } };
  }
  return {
    ...base,
    input: {
      ...input,
      pitch: m.pitch,
      ridgeLf: m.ridgeLf,
      hipLf: m.hipLf,
      rakesLf: m.rakesLf,
      eavesLf: m.eavesLf,
      valleysLf: m.valleysLf,
      stepFlashingLf: m.stepFlashingLf,
      pipeBoots: m.pipeBoots,
      ventCount: m.vents,
    },
  };
}

const PITCHES = Array.from({ length: MAX_PITCH - MIN_PITCH + 1 }, (_, i) => MIN_PITCH + i);
const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
/** The last day an order can be dated for. */
const LAST_DELIVERY_DATE = addDays(DEMO_TODAY, 180);
/** Space kept under the order card when it is sized to the window, in px. */
const CARD_GAP = 16;
/** The order lines never shrink below this, however short the window, in px. */
const MIN_LINES_HEIGHT = 160;

function Readout({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-blush-deep/70 pt-2.5 text-sm">
      <span className="text-ink-soft">{label}</span>
      <span className="tabular text-right font-medium text-ink">{children}</span>
    </p>
  );
}

/**
 * The Smart Order form: job, materials, accessories, measurements,
 * specifications, then delivery and notes on the left; the live priced order
 * on the right. Inputs live in React state; Save writes to the session database.
 */
export function SmartOrderForm({ initialJobId }: { initialJobId: string | null }) {
  const { db } = useDemoDb();
  const router = useRouter();
  const { saveMaterialOrder } = useDemoStore();
  const prices = useQuery((d) => getPriceList(d), []);
  const jobs = useQuery((d) => getJobs(d), []);
  const [state, setState] = useState<FormState>(() => stateFor(db, initialJobId));
  const [printing, setPrinting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { input } = state;
  const patch = (next: Partial<FormState>) => setState((s) => ({ ...s, ...next }));
  const set = <K extends keyof SmartOrderInput>(key: K, value: SmartOrderInput[K]) => setState((s) => ({ ...s, input: { ...s.input, [key]: value } }));

  const shingles = useMemo(() => prices.filter((p) => p.category === "Shingles" && p.unitsPerSquare), [prices]);
  const vents = useMemo(() => VENT_ITEM_IDS.flatMap((id) => prices.filter((p) => p.id === id)), [prices]);
  const order = useMemo(() => buildSmartOrder(input, prices, state.overrides), [input, prices, state.overrides]);
  const job = jobs.find((j) => j.id === state.jobId);
  const hasTakeOff = useQuery((d) => (state.jobId ? !!getJobMeasurements(d, state.jobId) : false), [state.jobId]);
  const underlayment = order.lines.find((l) => l.key === "underlayment");
  const perimeter = input.eavesLf + input.rakesLf;

  const setQty = (key: SmartOrderLineKey, qty: number | null) =>
    setState((s) => {
      const overrides = { ...s.overrides };
      if (qty === null) delete overrides[key];
      else overrides[key] = qty;
      return { ...s, overrides };
    });

  // A cleared, past or too-distant date blocks saving; it is never swapped for another date behind the user's back.
  const dateWord = input.delivery ? "delivery" : "pickup";
  const dateProblem = !isIsoDate(state.deliveryDate)
    ? `Enter a ${dateWord} date.`
    : state.deliveryDate < DEMO_TODAY
      ? `The ${dateWord} date cannot be before today, ${formatDate(DEMO_TODAY)}.`
      : state.deliveryDate > LAST_DELIVERY_DATE
        ? `The ${dateWord} date cannot be after ${formatDate(LAST_DELIVERY_DATE)}.`
        : null;
  const deliveryDate = dateProblem ? DEMO_TODAY : state.deliveryDate;
  const lines = toOrderLines(order.lines);
  const draft: MaterialOrderDraft = {
    jobId: state.jobId || null,
    customer: state.customer,
    address: state.address,
    delivery: input.delivery,
    deliveryDate,
    instructions: input.delivery ? state.instructions : "",
    crewNotes: state.crewNotes,
    notes: state.notes,
    squares: input.squares,
    pitch: input.pitch,
    wastePct: order.wastePct,
    ridgeLf: input.ridgeLf,
    hipLf: input.hipLf,
    rakesLf: input.rakesLf,
    eavesLf: input.eavesLf,
    valleysLf: input.valleysLf,
    stepFlashingLf: input.stepFlashingLf,
    taxBp: order.taxBp,
    deliveryFeeCents: order.deliveryFeeCents,
    lines,
  };
  const blocker = !lines.length
    ? "Enter the roof size or a quantity to start the order."
    : input.delivery && !state.address.trim()
      ? "Add the ship-to address, or switch to will call."
      : dateProblem;

  // On desktop the order card is sized to the window: the lines scroll inside it and the totals and
  // buttons stay in view. The room for the lines is measured from where the card sits right now
  // (lower on first load, higher once it sticks), then cut back to a whole row so none is sliced.
  const panelRef = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const box = linesRef.current;
    if (!panel || !box) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    let frame = 0;
    const fit = () => {
      frame = 0;
      if (!desktop.matches) {
        box.style.maxHeight = "";
        return;
      }
      const rest = panel.getBoundingClientRect().height - box.getBoundingClientRect().height;
      const room = Math.max(MIN_LINES_HEIGHT, window.innerHeight - panel.getBoundingClientRect().top - CARD_GAP - rest);
      const top = box.getBoundingClientRect().top - box.scrollTop;
      const ends = [...box.querySelectorAll("tr")].map((r) => r.getBoundingClientRect().bottom - top);
      const all = ends.at(-1) ?? 0;
      const whole = ends.filter((e) => e <= room).at(-1);
      box.style.maxHeight = all <= room ? "" : `${whole ?? room}px`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };
    fit();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [order, printing, blocker, error]);

  const save = () => {
    if (blocker || saving) return;
    setSaving(true);
    try {
      const id = saveMaterialOrder(draft);
      router.push(orderHref({ id, seeded: false }));
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "The order could not be saved.");
    }
  };

  if (printing) {
    const paper: PaperOrder = { ...draft, ...order.totals, number: null, status: null, jobNumber: job?.number ?? null, createdOn: DEMO_TODAY };
    return (
      <div>
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setPrinting(false)} className="inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-wine hover:underline">
            <span aria-hidden="true">←</span> Back to the order form
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={save} disabled={!!blocker || saving}>Save order</Button>
            <Button onClick={() => window.print()}>Print / Save PDF</Button>
          </div>
        </div>
        <MaterialOrderPaper order={paper} />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Smart Order"
        subtitle={`Roof take-off to a priced ${SUPPLIER.name} order. Quantities follow the measurements; type over any of them.`}
        backHref="/orders/"
        backLabel="Orders"
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card title="Job">
            <div className="space-y-4">
              <Field
                label="Start from a job"
                hint={
                  job
                    ? hasTakeOff
                      ? "Address, squares, shingle line and the roof take-off came from the job."
                      : "This repair has no take-off on file. Enter the measurements below."
                    : "Pick a job to fill in its address and measurements, or build a stock order."
                }
              >
                {(id) => (
                  <select id={id} className={cn(INPUT, "truncate")} value={state.jobId} onChange={(e) => setState(stateFor(db, e.target.value || null))}>
                    <option value="">No job (stock or walk-in order)</option>
                    {(["replace", "repair"] as JobType[]).map((type) => (
                      <optgroup key={type} label={`${JOB_TYPE_LABELS[type]} jobs`}>
                        {jobs.filter((j) => j.type === type).map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.number} · {j.customer} · {j.address}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                )}
              </Field>
              <TextInputField label="Customer" value={state.customer} onChange={(v) => patch({ customer: v })} placeholder="Customer or job name" />
              <TextInputField label="Ship-to address" value={state.address} onChange={(v) => patch({ address: v })} placeholder="Street, town, state" />
              {job && (
                <p className="text-sm text-ink-soft">
                  Project manager {job.pmName} ·{" "}
                  <Link href={`/jobs/${job.id}/`} className="font-medium text-wine hover:underline">
                    Open job {job.number}
                  </Link>
                </p>
              )}
            </div>
          </Card>

          <Card title="Materials">
            <div className="space-y-4">
              <SelectField
                label="Shingle line"
                value={input.shingleId}
                onChange={(v) => set("shingleId", v)}
                options={shingles.map((s) => ({ value: s.id, label: `${s.name} (${formatMoney(s.priceCents)} per ${s.unit})` }))}
                hint={`From the ${SUPPLIER.name} price list.`}
              />
              <div className="grid grid-cols-2 gap-4">
                <SelectField label="Shingle color" value={input.shingleColor} onChange={(v) => set("shingleColor", v)} options={SHINGLE_COLORS.map((c) => ({ value: c, label: c }))} />
                <SelectField label="Drip edge color" value={input.dripEdgeColor} onChange={(v) => set("dripEdgeColor", v)} options={DRIP_EDGE_COLORS.map((c) => ({ value: c, label: c }))} />
              </div>
              <Readout label="Underlayment">
                {underlayment ? underlayment.description : "Follows the roof size"}
                {order.steep && <span className="block text-xs font-medium text-gold-deep" data-testid="steep-note">Auto-switched: steep pitch</span>}
              </Readout>
            </div>
          </Card>

          <Card title="Accessories">
            <div className="grid grid-cols-2 gap-4">
              <NumberField label="Pipe boots" value={input.pipeBoots} onChange={(n) => set("pipeBoots", Math.round(n))} max={50} />
              <NumberField label="Vents" value={input.ventCount} onChange={(n) => set("ventCount", Math.round(n))} max={200} />
              <div className="col-span-2">
                <SelectField label="Vent type" value={input.ventItemId} onChange={(v) => set("ventItemId", v)} options={vents.map((v) => ({ value: v.id, label: `${v.name} (${formatMoney(v.priceCents)})` }))} />
              </div>
            </div>
          </Card>

          <Card title="Measurements">
            <div className="grid grid-cols-2 gap-4">
              <SelectField label="Main pitch" value={String(input.pitch)} onChange={(v) => set("pitch", Number(v))} options={PITCHES.map((p) => ({ value: String(p), label: `${p}/12` }))} />
              <NumberField label="Total squares" suffix="sq" value={input.squares} onChange={(n) => set("squares", n)} max={300} step={0.1} />
              <NumberField label="Ridges" suffix="LF" value={input.ridgeLf} onChange={(n) => set("ridgeLf", n)} max={2000} />
              <NumberField label="Hips" suffix="LF" value={input.hipLf} onChange={(n) => set("hipLf", n)} max={2000} />
              <NumberField label="Valleys" suffix="LF" value={input.valleysLf} onChange={(n) => set("valleysLf", n)} max={2000} />
              <NumberField label="Rakes" suffix="LF" value={input.rakesLf} onChange={(n) => set("rakesLf", n)} max={2000} />
              <NumberField label="Eaves" suffix="LF" value={input.eavesLf} onChange={(n) => set("eavesLf", n)} max={2000} />
              <NumberField label="Step flashing" suffix="LF" value={input.stepFlashingLf} onChange={(n) => set("stepFlashingLf", n)} max={1000} />
            </div>
            <div className="mt-4 space-y-2.5">
              <Readout label="Drip edge run">{formatNumber(perimeter, perimeter % 1 ? 1 : 0)} LF, eaves + rakes</Readout>
              <Readout label="Shingle waste">
                {order.wastePct}% at {input.pitch}/12, {Math.round(order.orderSquares * 100) / 100} sq to order
              </Readout>
            </div>
          </Card>

          <Card title="Specifications">
            <div className="space-y-4">
              <ChoiceField
                legend="Supplier delivery"
                value={input.delivery ? "yes" : "no"}
                onChange={(v) => set("delivery", v === "yes")}
                options={[{ value: "yes", label: "Yes, deliver" }, { value: "no", label: "No, will call" }]}
                hint={`Delivery is a flat ${formatMoney(SMART_ORDER_RULES.deliveryFeeCents)}. Will call has no fee.`}
              />
              <ChoiceField
                legend="Re-deck"
                value={state.redeck ? "yes" : "no"}
                onChange={(v) => {
                  patch({ redeck: v === "yes" });
                  set("redeckSheets", v === "yes" ? Math.max(input.redeckSheets, 4) : 0);
                }}
                options={[{ value: "no", label: "No re-deck" }, { value: "yes", label: "Add decking" }]}
              />
              {state.redeck && <NumberField label="Re-deck sheets" suffix="sheets" value={input.redeckSheets} onChange={(n) => set("redeckSheets", Math.round(n))} max={300} hint="7/16 in OSB, 32 square feet per sheet." />}
              <NumberField label="Sales tax" suffix="%" value={input.taxPct} onChange={(n) => set("taxPct", n)} max={SMART_ORDER_RULES.maxTaxPct} step={0.1} />
            </div>
          </Card>

          <Card title="Delivery and notes">
            <div className="space-y-4">
              <Field label={input.delivery ? "Delivery date" : "Pickup date"}>
                {(id) => (
                  <>
                    <input
                      id={id}
                      type="date"
                      className={cn(INPUT, "tabular")}
                      min={DEMO_TODAY}
                      max={LAST_DELIVERY_DATE}
                      value={state.deliveryDate}
                      aria-invalid={dateProblem ? true : undefined}
                      aria-describedby={dateProblem ? `${id}-problem` : undefined}
                      onChange={(e) => patch({ deliveryDate: e.target.value })}
                    />
                    {dateProblem && <p id={`${id}-problem`} className="mt-1 text-xs text-wine" data-testid="date-problem">{dateProblem}</p>}
                  </>
                )}
              </Field>
              <TextAreaField
                label="Delivery instructions"
                rows={2}
                disabled={!input.delivery}
                value={input.delivery ? state.instructions : ""}
                onChange={(v) => patch({ instructions: v })}
                placeholder={input.delivery ? "Rooftop load, driveway side, gate code" : "Not needed for will call"}
              />
              <TextAreaField label="Crew notes" value={state.crewNotes} onChange={(v) => patch({ crewNotes: v })} placeholder="Printed in the crew block" />
              <TextAreaField label="Additional items and notes for the yard" value={state.notes} onChange={(v) => patch({ notes: v })} placeholder="Anything the supplier should know" />
            </div>
          </Card>

          <div className="flex justify-end">
            <Button variant="secondary" size="sm" onClick={() => setConfirmReset(true)}>Reset form</Button>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-3">
          {/* On desktop the card fits the window (see the layout effect): the lines scroll, the totals and buttons stay in view. */}
          <div ref={panelRef} className="lg:sticky lg:top-20">
          <Card title="Material order">
            <p className="-mt-2 mb-2 text-sm text-ink-soft">
              {job ? `${job.number} · ${job.customer}` : "Stock order"} · {formatNumber(input.squares, input.squares % 1 ? 1 : 0)} sq at {input.pitch}/12 · {SUPPLIER.name}
            </p>
            <div ref={linesRef} className="lg:overflow-y-auto lg:pr-2">
              <OrderLinesTable order={order} onQty={setQty} />
            </div>
            {lines.length > 0 && (
              <div className="mt-4 lg:pr-2">
                <OrderTotalsList order={order} delivery={input.delivery} />
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-blush-deep pt-4">
              <p role="status" className={cn("mr-auto text-sm", error ? "text-wine" : "text-ink-soft")}>
                {error ?? blocker ?? "Saving keeps the order for this session."}
              </p>
              <Button variant="secondary" onClick={() => { setPrinting(true); window.scrollTo({ top: 0 }); }} disabled={!lines.length || !!dateProblem}>
                Print order form
              </Button>
              <Button onClick={save} disabled={!!blocker || saving}>Save order</Button>
            </div>
          </Card>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Clear the order form?"
        confirmLabel="Reset form"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setState(BLANK);
          setError(null);
          setConfirmReset(false);
        }}
      >
        Every input and typed quantity goes back to the starting example.
      </ConfirmDialog>
    </>
  );
}
