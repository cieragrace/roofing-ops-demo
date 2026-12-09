import { addDays } from "@/lib/format";
import { buildSmartOrder, toOrderLines, type QtyOverrides, type SmartOrderInput } from "@/lib/smart-order";
import { jobs } from "./jobs";
import { measurementsByJobId } from "./measurements";
import { priceList } from "./priceList";
import { DEMO_TODAY, type Job, type MaterialOrder, type MaterialOrderStatus, type Stage } from "./types";

// Four sample material orders, built with the same Smart Order rules the form
// uses, from seed jobs and their measurements. Ids continue at 7005 in session.

interface Plan {
  status: MaterialOrderStatus;
  /** The job is the newest replacement currently in one of these stages. */
  stages: Stage[];
  delivery: boolean;
  /** Delivery date, in days after the order date. */
  leadDays: number;
  /** An order still on its way: delivery date in days after the demo date instead. */
  dueInDays?: number;
  shingleColor: string;
  dripEdgeColor: string;
  ventItemId: string;
  redeckSheets: number;
  overrides: QtyOverrides;
  instructions: string;
  crewNotes: string;
  notes: string;
}

const PLANS: Plan[] = [
  {
    status: "delivered", stages: ["inspected", "invoiced"], delivery: true, leadDays: 3,
    shingleColor: "Weathered Slate", dripEdgeColor: "Charcoal", ventItemId: "box-vent", redeckSheets: 4, overrides: {},
    instructions: "Rooftop load. Driveway is on the left side of the house.",
    crewNotes: "Two layers to tear off. Protect the garden beds along the south wall.",
    notes: "Call the project manager 30 minutes before arrival.",
  },
  {
    status: "ordered", stages: ["scheduled"], delivery: true, leadDays: 4, dueInDays: 4,
    shingleColor: "Driftwood", dripEdgeColor: "Brown", ventItemId: "box-vent", redeckSheets: 0, overrides: { "coil-nails": 4 },
    instructions: "Ground drop on the driveway. No rooftop access for the boom truck.",
    crewNotes: "Steep rear slope. Bring roof jacks and harnesses.",
    notes: "One extra box of coil nails was added by hand for the detached garage.",
  },
  {
    status: "ordered", stages: ["permitted"], delivery: false, leadDays: 2,
    shingleColor: "Onyx", dripEdgeColor: "Black", ventItemId: "ridge-vent", redeckSheets: 0, overrides: {},
    instructions: "",
    crewNotes: "Crew picks up at the yard on the way to the job.",
    notes: "Will call. Please stage the order at the front gate by 7:00 AM.",
  },
  {
    status: "draft", stages: ["sold"], delivery: true, leadDays: 6,
    shingleColor: "Autumn Brown", dripEdgeColor: "Almond", ventItemId: "turbine-vent", redeckSheets: 0, overrides: {},
    instructions: "Rooftop load. Gate code is on the job card.",
    crewNotes: "",
    notes: "",
  },
];

function pickJob(stages: Stage[], taken: Set<string>): Job {
  const job = [...jobs].reverse().find((j) => j.type === "replace" && stages.includes(j.stage) && !taken.has(j.id));
  if (!job) throw new Error(`No replacement job in ${stages.join(" / ")} for a sample material order`);
  taken.add(job.id);
  return job;
}

function build(): MaterialOrder[] {
  const taken = new Set<string>();
  return PLANS.map((plan, i) => {
    const job = pickJob(plan.stages, taken);
    const m = measurementsByJobId[job.id];
    const input: SmartOrderInput = {
      squares: job.squares,
      pitch: m.pitch,
      ridgeLf: m.ridgeLf,
      hipLf: m.hipLf,
      rakesLf: m.rakesLf,
      eavesLf: m.eavesLf,
      valleysLf: m.valleysLf,
      stepFlashingLf: m.stepFlashingLf,
      pipeBoots: m.pipeBoots,
      ventCount: m.vents,
      ventItemId: plan.ventItemId,
      dripEdgeColor: plan.dripEdgeColor,
      shingleId: job.shingleItemId,
      shingleColor: plan.shingleColor,
      redeckSheets: plan.redeckSheets,
      delivery: plan.delivery,
      taxPct: 7.5,
    };
    const order = buildSmartOrder(input, priceList, plan.overrides);
    // Ordered when the job was permitted (or sold); a draft is written today.
    const base = job.stageDates.permitted ?? job.stageDates.sold ?? DEMO_TODAY;
    const createdOn = plan.status === "draft" ? DEMO_TODAY : addDays(base, 1);
    const id = String(7001 + i);
    return {
      id,
      number: `MO-${id}`,
      jobId: job.id,
      customer: job.customer,
      address: `${job.address}, ${job.town}, CO`,
      status: plan.status,
      createdOn,
      delivery: plan.delivery,
      deliveryDate: plan.dueInDays !== undefined ? addDays(DEMO_TODAY, plan.dueInDays) : addDays(createdOn, plan.leadDays),
      instructions: plan.instructions,
      crewNotes: plan.crewNotes,
      notes: plan.notes,
      squares: job.squares,
      pitch: m.pitch,
      wastePct: order.wastePct,
      ridgeLf: m.ridgeLf,
      hipLf: m.hipLf,
      rakesLf: m.rakesLf,
      eavesLf: m.eavesLf,
      valleysLf: m.valleysLf,
      stepFlashingLf: m.stepFlashingLf,
      taxBp: order.taxBp,
      deliveryFeeCents: order.deliveryFeeCents,
      lines: toOrderLines(order.lines),
    };
  });
}

export const materialOrders: MaterialOrder[] = build();
