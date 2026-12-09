"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/db/DemoDbProvider";
import { getPriceList } from "@/lib/db/queries";
import { BidSheet } from "./BidSheet";
import { buildRepair, buildReplacement, type Bid, type RepairInput, type ReplacementInput } from "./bid";
import { TextField } from "./fields";
import { RepairCalculator, REPAIR_DEFAULTS } from "./RepairCalculator";
import { ReplacementCalculator, REPLACEMENT_DEFAULTS } from "./ReplacementCalculator";

type Tab = "replacement" | "repair";

/**
 * Both calculators stay mounted (inputs survive the printed view). State is React-only.
 * Printing from the browser (Cmd+P) prints the bid sheet for the open tab, never the calculator.
 */
export function EstimatingWorkbench() {
  const [tab, setTab] = useState<Tab>("replacement");
  const [replacement, setReplacement] = useState<ReplacementInput>(REPLACEMENT_DEFAULTS);
  const [repair, setRepair] = useState<RepairInput>(REPAIR_DEFAULTS);
  const [customer, setCustomer] = useState("");
  const [address, setAddress] = useState("");
  const [printing, setPrinting] = useState<Bid | null>(null);
  const prices = useQuery((db) => getPriceList(db), []);
  // The bid for the open tab: what a browser print shows when the printed view is not open.
  const current = useMemo(() => (tab === "replacement" ? buildReplacement(replacement, prices) : buildRepair(repair, prices)), [tab, replacement, repair, prices]);

  const print = (bid: Bid) => {
    setPrinting(bid);
    window.scrollTo({ top: 0 });
  };

  return (
    <div>
      <div className={cn(!printing && "hidden print:block")}>
        <BidSheet bid={printing ?? current} customer={customer} address={address} onBack={() => setPrinting(null)} />
      </div>
      <div className={cn("no-print", printing && "hidden")}>
        <div role="tablist" aria-label="Bid builder" className="mb-5 flex gap-6 border-b border-blush-deep">
          {([["replacement", "Replacement bid"], ["repair", "Repair bid"]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              onClick={() => setTab(id)}
              className={cn("-mb-px min-h-11 border-b-2 px-1 py-2.5 text-sm font-medium", tab === id ? "border-wine text-wine" : "border-transparent text-ink-soft hover:text-wine")}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <TextField label="Customer (optional)" value={customer} onChange={setCustomer} placeholder="Customer name for the printed bid" />
          <TextField label="Property address (optional)" value={address} onChange={setAddress} placeholder="Address for the printed bid" />
        </div>
        <div role="tabpanel" id="panel-replacement" aria-labelledby="tab-replacement" hidden={tab !== "replacement"}>
          <ReplacementCalculator input={replacement} onChange={setReplacement} onPrint={print} />
        </div>
        <div role="tabpanel" id="panel-repair" aria-labelledby="tab-repair" hidden={tab !== "repair"}>
          <RepairCalculator input={repair} onChange={setRepair} onPrint={print} />
        </div>
      </div>
    </div>
  );
}
