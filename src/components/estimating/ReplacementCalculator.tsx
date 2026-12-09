"use client";

import { useMemo } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { LABOR_RATES, PITCH_OPTIONS } from "@/data/rates";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getPriceList } from "@/lib/db/queries";
import { BidSummary } from "./BidSummary";
import { buildReplacement, DEFAULT_TAX_RATE, type Bid, type ReplacementInput } from "./bid";
import { NumberField, SelectField } from "./fields";

export const REPLACEMENT_DEFAULTS: ReplacementInput = {
  squares: 28,
  pitchId: PITCH_OPTIONS[0].id,
  layers: 1,
  shingleId: "ridgeline-arch",
  wastePct: Math.round(LABOR_RATES.defaultWastePct * 100),
  iceWaterLf: 0,
  dripEdgeLf: 0,
  ridgeVentLf: 0,
  redeckSheets: 0,
  overheadPct: Math.round(LABOR_RATES.markupPct * 100),
  taxPct: Math.round(DEFAULT_TAX_RATE * 1000) / 10,
};

interface Props {
  input: ReplacementInput;
  onChange: (next: ReplacementInput) => void;
  onPrint: (bid: Bid) => void;
}

export function ReplacementCalculator({ input, onChange, onPrint }: Props) {
  const prices = useQuery((db) => getPriceList(db), []);
  const shingles = useMemo(() => prices.filter((p) => p.category === "Shingles" && p.unitsPerSquare), [prices]);
  const bid = useMemo(() => buildReplacement(input, prices), [input, prices]);
  const set = <K extends keyof ReplacementInput>(k: K, v: ReplacementInput[K]) => onChange({ ...input, [k]: v });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="min-w-0 space-y-6 lg:col-span-2">
        <Card title="Roof">
          <div className="space-y-4">
            <NumberField label="Roof size" suffix="squares" value={input.squares} onChange={(n) => set("squares", n)} max={200} step={0.5} hint="One square is 100 square feet." />
            <SelectField label="Pitch" value={input.pitchId} onChange={(v) => set("pitchId", v)} options={PITCH_OPTIONS.map((o) => ({ value: o.id, label: `${o.label}${o.multiplier > 1 ? `, labor x${o.multiplier}` : ""}` }))} />
            <SelectField label="Layers to tear off" value={String(input.layers)} onChange={(v) => set("layers", Number(v))} options={[1, 2, 3].map((n) => ({ value: String(n), label: `${n} ${n === 1 ? "layer" : "layers"}` }))} />
            <SelectField
              label="Shingle line"
              value={input.shingleId}
              onChange={(v) => set("shingleId", v)}
              options={shingles.map((s) => ({ value: s.id, label: `${s.name} (${formatMoney(s.priceCents)} per ${s.unit})` }))}
              hint="From the Summit Supply Co. price list."
            />
            <NumberField label="Waste" suffix="%" value={input.wastePct} onChange={(n) => set("wastePct", n)} max={30} step={1} />
          </div>
        </Card>
        <Card title="Add-ons">
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Ice and water" suffix="LF" value={input.iceWaterLf} onChange={(n) => set("iceWaterLf", n)} max={2000} step={10} />
            <NumberField label="Drip edge" suffix="LF" value={input.dripEdgeLf} onChange={(n) => set("dripEdgeLf", n)} max={2000} step={10} />
            <NumberField label="Ridge vent" suffix="LF" value={input.ridgeVentLf} onChange={(n) => set("ridgeVentLf", n)} max={500} step={4} />
            <NumberField label="Redeck" suffix="sheets" value={input.redeckSheets} onChange={(n) => set("redeckSheets", n)} max={200} step={1} />
          </div>
        </Card>
        <Card title="Margins">
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Overhead and profit" suffix="%" value={input.overheadPct} onChange={(n) => set("overheadPct", n)} max={60} step={0.5} />
            <NumberField label="Tax on materials" suffix="%" value={input.taxPct} onChange={(n) => set("taxPct", n)} max={15} step={0.1} />
          </div>
        </Card>
      </div>

      <div className="min-w-0 lg:col-span-3">
        <Card
          title="Replacement bid"
          className="lg:sticky lg:top-20"
          action={<Button size="sm" variant="secondary" onClick={() => onPrint(bid)}>Print bid</Button>}
        >
          <p className="-mt-2 mb-2 text-sm text-ink-soft">{bid.scope.join(". ")}.</p>
          <BidSummary bid={bid} />
        </Card>
      </div>
    </div>
  );
}
