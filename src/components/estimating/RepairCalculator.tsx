"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LABOR_RATES, REPAIR_ADD_ONS } from "@/data/rates";
import { formatMoney } from "@/lib/format";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getPriceList } from "@/lib/db/queries";
import { BidSummary } from "./BidSummary";
import { buildRepair, DEFAULT_TAX_RATE, type Bid, type RepairInput } from "./bid";
import { NumberField, Stepper } from "./fields";

export const REPAIR_DEFAULTS: RepairInput = {
  qty: { "pipe-boot": 2, "step-flashing": 10, "shingle-patch": 1 },
  hours: 2,
  trips: 1,
  overheadPct: Math.round(LABOR_RATES.markupPct * 100),
  taxPct: Math.round(DEFAULT_TAX_RATE * 1000) / 10,
};

interface Props {
  input: RepairInput;
  onChange: (next: RepairInput) => void;
  onPrint: (bid: Bid) => void;
}

export function RepairCalculator({ input, onChange, onPrint }: Props) {
  const prices = useQuery((db) => getPriceList(db), []);
  const bid = useMemo(() => buildRepair(input, prices), [input, prices]);
  const setQty = (id: string, n: number) => onChange({ ...input, qty: { ...input.qty, [id]: n } });

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="min-w-0 space-y-6 lg:col-span-2">
        <Card title="Repair items" padding="sm" className="sm:p-6">
          {REPAIR_ADD_ONS.map((a) => (
            <Stepper key={a.id} label={a.label} unit={a.unit} price={`${formatMoney(a.unitCents)} installed`} value={input.qty[a.id] ?? 0} onChange={(n) => setQty(a.id, n)} step={a.unit === "linear ft" ? 5 : 1} />
          ))}
        </Card>
        <Card title="Time and trip" padding="sm" className="sm:p-6">
          <Stepper label="Labor hours" unit="hour" price={formatMoney(LABOR_RATES.repairHourlyCents)} value={input.hours} onChange={(n) => onChange({ ...input, hours: n })} step={0.5} max={80} />
          <Stepper label="Trip charge" unit="visit" price={formatMoney(LABOR_RATES.repairTripChargeCents)} value={input.trips} onChange={(n) => onChange({ ...input, trips: n })} max={10} />
        </Card>
        <Card title="Margins">
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Overhead and profit" suffix="%" value={input.overheadPct} onChange={(n) => onChange({ ...input, overheadPct: n })} max={60} step={0.5} />
            <NumberField label="Tax on materials" suffix="%" value={input.taxPct} onChange={(n) => onChange({ ...input, taxPct: n })} max={15} step={0.1} />
          </div>
        </Card>
      </div>
      <div className="min-w-0 lg:col-span-3">
        <Card title="Repair bid" className="lg:sticky lg:top-20" action={<Button size="sm" variant="secondary" onClick={() => onPrint(bid)}>Print bid</Button>}>
          {bid.scope.length > 0 && <p className="-mt-2 mb-2 text-sm text-ink-soft">{bid.scope.join(". ")}.</p>}
          <BidSummary bid={bid} />
        </Card>
      </div>
    </div>
  );
}
