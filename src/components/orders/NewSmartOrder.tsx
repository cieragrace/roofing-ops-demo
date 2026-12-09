"use client";

import { useSearchParams } from "next/navigation";
import { SmartOrderForm } from "./SmartOrderForm";

/** Reads ?job= and starts the form for that job. Must render inside <Suspense>. */
export function NewSmartOrder() {
  const job = useSearchParams().get("job");
  // Keyed by job so a different ?job= starts a fresh form.
  return <SmartOrderForm key={job ?? ""} initialJobId={job} />;
}
