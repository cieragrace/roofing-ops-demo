"use client";

import { useSearchParams } from "next/navigation";
import { MaterialOrderDocument } from "./MaterialOrderDocument";

/** Reads ?id= and shows that order. Must render inside <Suspense>. */
export function SessionOrder() {
  return <MaterialOrderDocument id={useSearchParams().get("id") ?? ""} />;
}
