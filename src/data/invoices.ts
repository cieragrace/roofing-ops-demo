import { addDays } from "@/lib/format";
import { jobs } from "./jobs";
import { createRng } from "./seed-utils";
import { DEMO_TODAY, type Invoice, type InvoiceLine, type Job } from "./types";

// Contractor invoices for built jobs, generated deterministically.
// Roughly 40 across the year: most paid, recent ones due, a few overdue.

const NET_DAYS = 14;

function laborLines(job: Job, rng: ReturnType<typeof createRng>): InvoiceLine[] {
  if (job.type === "replace") {
    const lines: InvoiceLine[] = [
      { description: "Tear-off and install, asphalt shingles", qty: job.squares, unit: "sq", unitCents: rng.pick([9500, 9800, 10200, 10500]) },
    ];
    if (rng.next() < 0.3) lines.push({ description: "Additional layer tear-off", qty: job.squares, unit: "sq", unitCents: 1500 });
    if (rng.next() < 0.35) lines.push({ description: "Steep pitch charge", qty: job.squares, unit: "sq", unitCents: 1200 });
    if (rng.next() < 0.6) lines.push({ description: "Ridge vent install", qty: rng.int(24, 64), unit: "lf", unitCents: 350 });
    if (rng.next() < 0.25) lines.push({ description: "Decking replacement", qty: rng.int(1, 6), unit: "sheet", unitCents: 6500 });
    return lines;
  }
  const lines: InvoiceLine[] = [
    { description: "Repair labor", qty: rng.int(2, 4) + job.squares, unit: "hr", unitCents: 6500 },
  ];
  if (rng.next() < 0.6) lines.push({ description: "Pipe boot replacement", qty: rng.int(1, 3), unit: "ea", unitCents: 4500 });
  if (rng.next() < 0.45) lines.push({ description: "Step flashing repair", qty: rng.int(6, 20), unit: "lf", unitCents: 900 });
  if (rng.next() < 0.3) lines.push({ description: "Sealant and fastener touch-up", qty: 1, unit: "ea", unitCents: 7500 });
  return lines;
}

function extraLines(contractorId: string, job: Job, rng: ReturnType<typeof createRng>): InvoiceLine[] {
  switch (contractorId) {
    case "wren-thistle":
      return [
        { description: "Seamless gutter, 5 in", qty: rng.int(60, 180), unit: "lf", unitCents: 950 },
        { description: "Downspout", qty: rng.int(3, 6), unit: "ea", unitCents: 8500 },
      ];
    case "marigold-metal":
      return [
        { description: "Custom chimney flashing", qty: 1, unit: "ea", unitCents: rng.pick([38500, 42000, 46500]) },
        { description: "Counter flashing", qty: rng.int(10, 40), unit: "lf", unitCents: 1400 },
      ];
    default:
      return [
        { description: "Debris haul-off, 20 yd load", qty: job.squares > 30 ? 2 : 1, unit: "load", unitCents: 39500 },
        { description: "Landfill fee", qty: 1, unit: "ea", unitCents: rng.pick([6500, 8000, 9500]) },
      ];
  }
}

function build(): Invoice[] {
  const rng = createRng(4101);
  const built = jobs
    .filter((j) => j.stageDates.built)
    .sort((a, b) => (a.stageDates.built as string).localeCompare(b.stageDates.built as string) || a.id.localeCompare(b.id));

  const drafts: Omit<Invoice, "id" | "number">[] = [];
  const extras = ["wren-thistle", "marigold-metal", "copper-finch"];
  let extraIndex = 0;

  const push = (job: Job, contractorId: string, lines: InvoiceLine[], lagDays: number) => {
    const issueDate = addDays(job.stageDates.built as string, lagDays);
    if (issueDate > DEMO_TODAY) return;
    const dueDate = addDays(issueDate, NET_DAYS);
    const n = drafts.length;
    // Invoices due more than a week ago are paid, except a few left open for the aging report.
    const leftOpen = n % 13 === 5;
    const paid = dueDate < addDays(DEMO_TODAY, -7) && !leftOpen;
    const paidDate = paid ? addDays(dueDate, rng.int(-6, 3)) : null;
    drafts.push({
      contractorId,
      jobId: job.id,
      issueDate,
      dueDate,
      paidDate,
      status: paid ? "paid" : "due",
      lines,
      ...(contractorId === "copper-finch" ? { memo: "Includes dump ticket copy on request." } : {}),
    });
  };

  built.forEach((job, i) => {
    const recent = (job.stageDates.built as string) >= addDays(DEMO_TODAY, -30);
    // Most built jobs have a labor invoice on file; every recent one does.
    if (recent || i % 5 < 3) {
      const contractorId =
        job.type === "repair" ? "lantern-hill" : rng.next() < 0.55 ? "bluebird-ridge" : "aspen-ash";
      push(job, contractorId, laborLines(job, rng), rng.int(1, 4));
    }
    if (job.type === "replace" && i % 2 === 0) {
      const contractorId = extras[extraIndex++ % extras.length];
      push(job, contractorId, extraLines(contractorId, job, rng), rng.int(2, 6));
    }
  });

  drafts.sort((a, b) => a.issueDate.localeCompare(b.issueDate));
  return drafts.map((d, i) => ({ id: String(4101 + i), number: `INV-${4101 + i}`, ...d }));
}

export const invoices: Invoice[] = build();
