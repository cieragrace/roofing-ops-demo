import type { ContractorDocument, DocType } from "./types";

// Compliance seed. Demo "today" is 2026-11-20. Everything here is fictional.
// Scenario per contractor:
//   bluebird-ridge  fully current
//   aspen-ash       certificate of insurance expires in 12 days
//   lantern-hill    workers' comp certificate expired 20 days ago
//   wren-thistle    W-9 missing
//   marigold-metal  fully current (workers' comp exemption on file)
//   copper-finch    agreement missing, workers' comp expires in 9 days

const CARRIER_GL = "Front Range Mutual (demo)";
const CARRIER_WC = "Alpine Casualty Group (demo)";

/** Types each contractor must keep. A license is required only for trades that need one. */
export const requiredDocuments: { contractorId: string; types: DocType[] }[] = [
  { contractorId: "bluebird-ridge", types: ["w9", "coi", "workers_comp", "agreement", "license"] },
  { contractorId: "aspen-ash", types: ["w9", "coi", "workers_comp", "agreement", "license"] },
  { contractorId: "lantern-hill", types: ["w9", "coi", "workers_comp", "agreement", "license"] },
  { contractorId: "wren-thistle", types: ["w9", "coi", "workers_comp", "agreement"] },
  { contractorId: "marigold-metal", types: ["w9", "coi", "workers_comp", "agreement"] },
  { contractorId: "copper-finch", types: ["w9", "coi", "workers_comp", "agreement"] },
];

export const contractorDocuments: ContractorDocument[] = [
  // bluebird-ridge: all current
  { contractorId: "bluebird-ridge", docType: "w9", receivedOn: "2022-03-10", expiresOn: null },
  { contractorId: "bluebird-ridge", docType: "coi", carrier: CARRIER_GL, reference: "POL-DEMO-GL-40127", receivedOn: "2026-03-01", expiresOn: "2027-03-01" },
  { contractorId: "bluebird-ridge", docType: "workers_comp", carrier: CARRIER_WC, reference: "POL-DEMO-WC-31884", receivedOn: "2026-04-15", expiresOn: "2027-04-15" },
  { contractorId: "bluebird-ridge", docType: "agreement", reference: "AGR-DEMO-2026-01", receivedOn: "2026-02-01", expiresOn: "2027-02-01" },
  { contractorId: "bluebird-ridge", docType: "license", reference: "DEMO-CO-CTR-7731", receivedOn: "2025-07-01", expiresOn: "2027-06-30" },

  // aspen-ash: COI expiring soon
  { contractorId: "aspen-ash", docType: "w9", receivedOn: "2023-05-01", expiresOn: null },
  { contractorId: "aspen-ash", docType: "coi", carrier: CARRIER_GL, reference: "POL-DEMO-GL-40233", receivedOn: "2025-12-02", expiresOn: "2026-12-02" },
  { contractorId: "aspen-ash", docType: "workers_comp", carrier: CARRIER_WC, reference: "POL-DEMO-WC-31902", receivedOn: "2026-05-20", expiresOn: "2027-05-20" },
  { contractorId: "aspen-ash", docType: "agreement", reference: "AGR-DEMO-2026-02", receivedOn: "2026-02-01", expiresOn: "2027-02-01" },
  { contractorId: "aspen-ash", docType: "license", reference: "DEMO-CO-CTR-8120", receivedOn: "2025-09-01", expiresOn: "2027-08-31" },

  // lantern-hill: workers' comp expired
  { contractorId: "lantern-hill", docType: "w9", receivedOn: "2021-09-20", expiresOn: null },
  { contractorId: "lantern-hill", docType: "coi", carrier: CARRIER_GL, reference: "POL-DEMO-GL-40310", receivedOn: "2026-06-10", expiresOn: "2027-06-10" },
  { contractorId: "lantern-hill", docType: "workers_comp", carrier: CARRIER_WC, reference: "POL-DEMO-WC-31650", receivedOn: "2025-10-31", expiresOn: "2026-10-31" },
  { contractorId: "lantern-hill", docType: "agreement", reference: "AGR-DEMO-2026-03", receivedOn: "2026-03-15", expiresOn: "2027-03-15" },
  { contractorId: "lantern-hill", docType: "license", reference: "DEMO-CO-CTR-6504", receivedOn: "2025-11-01", expiresOn: "2027-10-31" },

  // wren-thistle: W-9 missing (no row)
  { contractorId: "wren-thistle", docType: "coi", carrier: CARRIER_GL, reference: "POL-DEMO-GL-40418", receivedOn: "2026-02-14", expiresOn: "2027-02-14" },
  { contractorId: "wren-thistle", docType: "workers_comp", carrier: CARRIER_WC, reference: "POL-DEMO-WC-32011", receivedOn: "2026-03-30", expiresOn: "2027-03-30" },
  { contractorId: "wren-thistle", docType: "agreement", reference: "AGR-DEMO-2026-04", receivedOn: "2026-01-08", expiresOn: "2027-01-08" },

  // marigold-metal: all current, workers' comp exemption
  { contractorId: "marigold-metal", docType: "w9", receivedOn: "2023-08-22", expiresOn: null },
  { contractorId: "marigold-metal", docType: "coi", carrier: CARRIER_GL, reference: "POL-DEMO-GL-40502", receivedOn: "2026-08-01", expiresOn: "2027-08-01" },
  { contractorId: "marigold-metal", docType: "workers_comp", carrier: "State exemption, sole proprietor (demo)", reference: "EXM-DEMO-5520", isExemption: true, receivedOn: "2026-02-01", expiresOn: "2027-01-31" },
  { contractorId: "marigold-metal", docType: "agreement", reference: "AGR-DEMO-2026-05", receivedOn: "2026-04-01", expiresOn: "2027-04-01" },

  // copper-finch: agreement missing (no row), workers' comp expiring soon
  { contractorId: "copper-finch", docType: "w9", receivedOn: "2024-04-05", expiresOn: null },
  { contractorId: "copper-finch", docType: "coi", carrier: CARRIER_GL, reference: "POL-DEMO-GL-40677", receivedOn: "2026-05-05", expiresOn: "2027-05-05" },
  { contractorId: "copper-finch", docType: "workers_comp", carrier: CARRIER_WC, reference: "POL-DEMO-WC-32140", receivedOn: "2025-11-29", expiresOn: "2026-11-29" },
];
