import { addDays } from "@/lib/format";
import { pms } from "./pms";
import { createRng } from "./seed-utils";
import { DEMO_TODAY, STAGES, type Job, type JobType, type Stage } from "./types";

// 60 fictional jobs, generated deterministically from a fixed seed.
// People, streets and amounts are invented.

/** [replacements, repairs] per PM, in `pms` order. Totals: 36 replace, 24 repair. */
const PLAN: [number, number][] = [
  [7, 3],
  [5, 4],
  [6, 2],
  [4, 5],
  [5, 3],
  [3, 4],
  [4, 2],
  [2, 1],
];

/** [muniId, town] — ids match municipalities.ts */
const TOWNS: [string, string][] = [
  ["lakewood", "Lakewood"],
  ["arvada", "Arvada"],
  ["golden", "Golden"],
  ["littleton", "Littleton"],
  ["westminster", "Westminster"],
  ["englewood", "Englewood"],
];

const FIRST = [
  "Adele", "Bennett", "Carys", "Dorian", "Elodie", "Felix", "Greta", "Hollis", "Ingrid", "Jasper",
  "Keziah", "Leander", "Maeve", "Nikolai", "Odette", "Percy", "Quentin", "Rosalind", "Silas", "Tamsin",
];
const LAST = [
  "Ashdown", "Bellweather", "Corwin", "Dunmore", "Everleigh", "Fairbrook", "Glenhaven", "Hartwell",
  "Islington", "Jessamy", "Kingsley", "Lockridge", "Merriweather", "Northcott", "Oakhurst", "Pemberly",
  "Quillfeather", "Ravenscroft", "Stanhope", "Thackeray",
];
const STREETS = [
  "Larkspur Court", "Juniper Hollow Road", "Marigold Lane", "Silverleaf Way", "Thistledown Drive",
  "Foxglove Circle", "Bramblewood Street", "Columbine Terrace", "Elk Meadow Lane", "Saddleback Court",
  "Windrow Place", "Quail Feather Drive", "Honeylocust Way", "Sagebrush Bend", "Cinder Cone Road",
  "Paintbrush Lane", "Lupine Ridge Drive", "Kettle Pond Court",
];

/** [min, max] days to reach each stage from the previous one. */
const DURATIONS: Record<JobType, Record<Exclude<Stage, "sold">, [number, number]>> = {
  replace: {
    permitted: [2, 8],
    scheduled: [6, 20],
    built: [5, 21],
    inspected: [2, 10],
    invoiced: [2, 6],
    closed: [10, 30],
  },
  repair: {
    permitted: [1, 4],
    scheduled: [2, 8],
    built: [3, 12],
    inspected: [1, 7],
    invoiced: [1, 5],
    closed: [7, 24],
  },
};

const SHINGLES = ["ridgeline-arch", "ridgeline-arch", "stormcrest-ir", "stormcrest-ir", "aurelia-designer"];

function build(): Job[] {
  const rng = createRng(20261120);
  const drafts: Omit<Job, "id" | "number">[] = [];

  PLAN.forEach(([replaceCount, repairCount], pmIndex) => {
    const pm = pms[pmIndex];
    const types: JobType[] = [
      ...Array<JobType>(replaceCount).fill("replace"),
      ...Array<JobType>(repairCount).fill("repair"),
    ];
    for (const type of types) {
      // About half of jobs sold in the last 11 weeks so the pipeline has work in every stage.
      const soldDaysAgo = rng.next() < 0.55 ? rng.int(2, 75) : rng.int(71, 318);
      const stageDates: Partial<Record<Stage, string>> = { sold: addDays(DEMO_TODAY, -soldDaysAgo) };
      let stage: Stage = "sold";
      let cursor = stageDates.sold as string;
      for (const next of STAGES.slice(1)) {
        const [min, max] = DURATIONS[type][next as Exclude<Stage, "sold">];
        cursor = addDays(cursor, rng.int(min, max));
        if (cursor > DEMO_TODAY) break;
        stageDates[next] = cursor;
        stage = next;
      }

      // Round-robin with a little jitter keeps towns evenly represented.
      const [muniId, town] = TOWNS[(drafts.length + rng.int(0, 1)) % TOWNS.length];
      const squares = type === "replace" ? rng.int(12, 45) : rng.int(1, 6);
      const shingleItemId = rng.pick(SHINGLES);
      const perSquare =
        shingleItemId === "aurelia-designer" ? rng.int(690, 760) : shingleItemId === "stormcrest-ir" ? rng.int(585, 640) : rng.int(495, 545);
      const contractCents =
        type === "replace"
          ? Math.round((squares * perSquare) / 5) * 500
          : (450 + squares * rng.int(260, 420) + rng.int(0, 12) * 25) * 100;

      drafts.push({
        customer: `${rng.pick(FIRST)} ${rng.pick(LAST)}`,
        address: `${rng.int(11, 98) * 100 + rng.int(1, 89)} ${rng.pick(STREETS)}`,
        town,
        muniId,
        pmId: pm.id,
        type,
        squares,
        shingleItemId,
        stage,
        stageDates,
        contractCents,
      });
    }
  });

  // Number jobs in the order they were sold.
  drafts.sort((a, b) => (a.stageDates.sold as string).localeCompare(b.stageDates.sold as string));
  return drafts.map((d, i) => ({ id: String(1001 + i), number: `J-${1001 + i}`, ...d }));
}

export const jobs: Job[] = build();

export const jobById: Record<string, Job> = Object.fromEntries(jobs.map((j) => [j.id, j]));
