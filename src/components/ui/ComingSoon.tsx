import { Card } from "./Card";

/** Placeholder body for section routes that have not been built yet. */
export function ComingSoon({ note }: { note?: string }) {
  return (
    <Card padding="lg">
      <p className="font-serif text-2xl font-semibold text-wine">Coming soon</p>
      <p className="mt-2 max-w-prose text-sm text-ink-soft">
        {note ?? "This section is being built. The rest of the demo is ready to explore."}
      </p>
    </Card>
  );
}
