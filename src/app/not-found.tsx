import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Page Not Found" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-dashed border-blush-deep px-4 py-10 text-center">
      <h1 className="text-2xl font-semibold text-wine">Page not found</h1>
      <p className="mt-2 text-sm text-ink-soft">That page does not exist in this demo. Head back to the dashboard to pick a section.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <ButtonLink href="/">Dashboard</ButtonLink>
      </div>
    </div>
  );
}
