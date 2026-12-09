import { jobs } from "./jobs";
import { createRng } from "./seed-utils";
import type { JobMeasurements } from "./types";

// Roof measurements for every replacement job, derived from the job's squares
// with a generator seeded by the job id, so each build produces the same roof.
// Repairs have no take-off on file.

const PITCHES = [4, 5, 6, 6, 6, 7, 8, 8, 9, 10, 12];

function measure(jobId: string, squares: number): JobMeasurements {
  const rng = createRng(Number(jobId) * 7919);
  // Side of a square with the same area as the roof surface, in feet.
  const side = Math.sqrt(squares * 100);
  const run = (min: number, max: number) => Math.round((side * (min + rng.next() * (max - min))) / 2) * 2;
  const hipped = rng.next() < 0.45;
  return {
    jobId,
    pitch: rng.pick(PITCHES),
    ridgeLf: run(0.7, 1.1),
    hipLf: hipped ? run(0.6, 1.2) : 0,
    rakesLf: hipped ? run(0.4, 0.8) : run(1.3, 1.9),
    eavesLf: run(2, 2.6),
    valleysLf: rng.next() < 0.6 ? run(0.3, 0.9) : 0,
    stepFlashingLf: rng.next() < 0.7 ? rng.int(4, 20) * 2 : 0,
    pipeBoots: rng.int(2, 5),
    vents: Math.max(3, Math.round(squares / 5) + rng.int(-1, 1)),
  };
}

export const jobMeasurements: JobMeasurements[] = jobs.filter((j) => j.type === "replace").map((j) => measure(j.id, j.squares));

export const measurementsByJobId: Record<string, JobMeasurements> = Object.fromEntries(jobMeasurements.map((m) => [m.jobId, m]));
