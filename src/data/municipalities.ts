import { addDays } from "@/lib/format";
import { jobs } from "./jobs";
import { createRng } from "./seed-utils";
import type { InspectionLogEntry, InspectionRequirement, Job, Municipality } from "./types";

// Six municipalities with INVENTED license numbers, code notes, permit rules and inspectors.
// Town names are real places; nothing here describes their actual requirements.

type Base = Omit<Municipality, "inspectionLog">;

const insp = (midRoof: boolean, ladder: boolean, finalNote: string): InspectionRequirement[] => [
  {
    type: "mid-roof",
    required: midRoof,
    note: midRoof ? "Called in once underlayment and flashing are down, before shingles cover them." : "Not required. Photo documentation is accepted instead.",
  },
  { type: "final", required: true, note: finalNote },
  {
    type: "ladder",
    required: ladder,
    note: ladder ? "A secured ladder must be set at the eave for the inspector." : "Inspector brings their own access equipment.",
  },
];

const base: Base[] = [
  {
    id: "lakewood",
    name: "Lakewood",
    county: "Jefferson County",
    license: { name: "Class C Roofing Contractor", number: "DEMO-LKW-24817", issued: "2026-04-01", expiration: "2027-03-31" },
    codeEdition: "2021 IRC with local amendments",
    codeNotes: [
      "Class 4 impact-rated shingles required on full replacements.",
      "Ice barrier required from the eave to 24 in inside the exterior wall line.",
      "Drip edge required at eaves and rakes.",
    ],
    permit: {
      required: true,
      feeCents: 18500,
      turnaroundDays: 2,
      portal: "Online permit portal",
      steps: [
        "Submit the re-roof application with the signed contract.",
        "Pay the permit fee online.",
        "Post the permit card at the job site.",
        "Schedule the mid-roof inspection.",
        "Schedule the final inspection after completion.",
      ],
    },
    inspections: insp(true, true, "Within 10 days of completion. Permit card on site."),
    inspectors: ["Dana Whitlock", "Reuben Okafor"],
  },
  {
    id: "arvada",
    name: "Arvada",
    county: "Jefferson County",
    license: { name: "Roofing Contractor License", number: "DEMO-ARV-30562", issued: "2026-01-01", expiration: "2026-12-31" },
    codeEdition: "2021 IRC",
    codeNotes: [
      "Maximum of one existing layer may remain. Two or more require full tear-off.",
      "Six nails per shingle in high-wind zones.",
      "Drip edge required at eaves and rakes.",
    ],
    permit: {
      required: true,
      feeCents: 15000,
      turnaroundDays: 1,
      portal: "Online permit portal",
      steps: [
        "Apply online with the property address and roof area.",
        "Upload the license and insurance certificate.",
        "Pay the fee and print the permit.",
        "Schedule the final inspection after completion.",
      ],
    },
    inspections: insp(false, true, "Schedule online. Next-day slots are typical."),
    inspectors: ["Imani Castellanos", "Walter Prescott"],
  },
  {
    id: "golden",
    name: "Golden",
    county: "Jefferson County",
    license: { name: "General Contractor, Roofing Endorsement", number: "DEMO-GLD-11904", issued: "2025-11-01", expiration: "2026-10-31" },
    codeEdition: "2018 IRC with local amendments",
    codeNotes: [
      "Class A fire-rated assembly required in the wildland interface area.",
      "Ice barrier required at eaves and valleys.",
      "Historic district homes need design review before a permit is issued.",
    ],
    permit: {
      required: true,
      feeCents: 22500,
      turnaroundDays: 5,
      portal: "In person or by email",
      steps: [
        "Confirm whether the property is in the historic district.",
        "Submit the application and product data sheets.",
        "Wait for plan review approval.",
        "Pay the fee and collect the permit.",
        "Schedule mid-roof and final inspections.",
      ],
    },
    inspections: insp(true, false, "Inspector meets the crew lead on site."),
    inspectors: ["Greta Lindahl", "Marcus Odum"],
  },
  {
    id: "littleton",
    name: "Littleton",
    county: "Arapahoe County",
    license: { name: "Class D Roofing Contractor", number: "DEMO-LTN-47231", issued: "2026-07-01", expiration: "2027-06-30" },
    codeEdition: "2021 IRC",
    codeNotes: [
      "Ice barrier required from the eave to 24 in inside the exterior wall line.",
      "Attic ventilation must be brought to current code on full replacements.",
    ],
    permit: {
      required: true,
      feeCents: 16500,
      turnaroundDays: 3,
      portal: "Online permit portal",
      steps: [
        "Submit the application online.",
        "Pay the permit fee.",
        "Post the permit card at the job site.",
        "Schedule the mid-roof inspection.",
        "Schedule the final inspection after completion.",
      ],
    },
    inspections: insp(true, true, "Ladder must extend 3 ft above the eave."),
    inspectors: ["Soledad Rivera", "Hollis Brandt"],
  },
  {
    id: "westminster",
    name: "Westminster",
    county: "Adams County",
    license: { name: "Roofing Contractor Registration", number: "DEMO-WST-58340", issued: "2025-12-16", expiration: "2026-12-15" },
    codeEdition: "2021 IRC with local amendments",
    codeNotes: [
      "Class 4 impact-rated shingles required on full replacements.",
      "Drip edge required at eaves and rakes.",
      "Like-for-like re-roofs need no permit. A job notice is filed instead.",
    ],
    permit: {
      required: false,
      feeCents: 0,
      turnaroundDays: 1,
      portal: "Online job notice",
      steps: [
        "File the online job notice before work starts. There is no fee.",
        "Upload photos of the underlayment and flashing.",
        "Schedule the final inspection after completion.",
      ],
    },
    inspections: insp(false, false, "Photos of underlayment and flashing must be uploaded before the visit."),
    inspectors: ["Priya Anand", "Desmond Hale"],
  },
  {
    id: "englewood",
    name: "Englewood",
    county: "Arapahoe County",
    license: { name: "Class C Roofing Contractor", number: "DEMO-ENG-66075", issued: "2026-02-01", expiration: "2027-01-31" },
    codeEdition: "2018 IRC",
    codeNotes: [
      "Maximum of two layers total. A third layer requires full tear-off.",
      "Ice barrier required at eaves.",
    ],
    permit: {
      required: true,
      feeCents: 14000,
      turnaroundDays: 2,
      portal: "Online permit portal",
      steps: [
        "Submit the application with the contract value.",
        "Pay the permit fee.",
        "Post the permit card at the job site.",
        "Schedule mid-roof and final inspections.",
      ],
    },
    inspections: insp(true, true, "Same-week scheduling. Permit card on site."),
    inspectors: ["Nora Fitzgerald", "Tomas Beaumont"],
  },
];

const FAIL_NOTES = [
  "Drip edge missing at the north rake. Corrected and re-inspected.",
  "Exposed fasteners at the ridge. Sealed and re-inspected.",
  "Permit card not posted. Re-inspection scheduled.",
];

function buildLog(): InspectionLogEntry[] {
  const rng = createRng(780);
  const midRoofMunis = new Set(base.filter((m) => m.inspections[0].required).map((m) => m.id));
  const inspectors = new Map(base.map((m) => [m.id, m.inspectors]));
  // Each municipality's inspectors take jobs in turn, by job number.
  const inspectorFor = (job: Job) => {
    const names = inspectors.get(job.muniId) ?? [];
    return names[Number(job.id) % names.length];
  };
  const entries: Omit<InspectionLogEntry, "id">[] = [];

  for (const job of jobs) {
    const { built, inspected } = job.stageDates;
    const inspector = inspectorFor(job);
    if (built && job.type === "replace" && midRoofMunis.has(job.muniId)) {
      entries.push({ muniId: job.muniId, jobId: job.id, type: "mid-roof", date: built, result: "pass", inspector, note: "Underlayment and flashing approved." });
    }
    if (inspected) {
      if (rng.next() < 0.14 && inspected > (built as string)) {
        entries.push({ muniId: job.muniId, jobId: job.id, type: "final", date: addDays(inspected, -1), result: "fail", inspector, note: rng.pick(FAIL_NOTES) });
      }
      entries.push({ muniId: job.muniId, jobId: job.id, type: "final", date: inspected, result: "pass", inspector, note: "Final approved. Permit closed." });
    }
  }

  entries.sort((a, b) => b.date.localeCompare(a.date) || a.jobId.localeCompare(b.jobId));
  return entries.map((e, i) => ({ id: `insp-${String(i + 1).padStart(3, "0")}`, ...e }));
}

/** Every inspection across all municipalities, newest first. */
export const inspectionLog: InspectionLogEntry[] = buildLog();

export const municipalities: Municipality[] = base.map((m) => ({
  ...m,
  inspectionLog: inspectionLog.filter((e) => e.muniId === m.id),
}));

export const municipalityById: Record<string, Municipality> = Object.fromEntries(
  municipalities.map((m) => [m.id, m]),
);
