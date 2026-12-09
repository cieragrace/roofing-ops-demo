import { cn } from "@/lib/cn";

interface LogoProps {
  /** full: stacked mark + wordmark. compact: mark + one-line wordmark (top bar). mark: monogram only. */
  variant?: "full" | "compact" | "mark";
  /** color: wine + gold on light. light: blush + gold on dark backgrounds. */
  tone?: "color" | "light";
  className?: string;
}

/** Overlapping CG monogram: gold G set low and right, wine C over it. Transparent background. */
function Monogram({ tone, className }: { tone: "color" | "light"; className?: string }) {
  const c = tone === "light" ? "var(--color-blush)" : "var(--color-wine)";
  const g = tone === "light" ? "var(--color-gold-soft)" : "var(--color-gold)";
  return (
    <svg viewBox="0 0 58 62" className={className} aria-hidden="true" focusable="false">
      <g fontFamily="var(--font-serif)" fontWeight={600} fontSize={42}>
        <text x={19} y={55} fill={g}>
          G
        </text>
        <text x={3} y={38} fill={c}>
          C
        </text>
      </g>
    </svg>
  );
}

export function Logo({ variant = "full", tone = "color", className }: LogoProps) {
  const ink = tone === "light" ? "text-blush" : "text-wine";

  if (variant === "mark") {
    return (
      <span role="img" aria-label="Ciera Grace Consulting" className={cn("inline-flex", className)}>
        <Monogram tone={tone} className="h-10 w-auto" />
      </span>
    );
  }

  if (variant === "compact") {
    return (
      <span role="img" aria-label="Ciera Grace Consulting" className={cn("inline-flex items-center gap-2", ink, className)}>
        <Monogram tone={tone} className="h-10 w-auto shrink-0" />
        <span aria-hidden="true" className="flex flex-col leading-none">
          <span className="font-serif text-[1.2rem] font-semibold tracking-tight">Ciera Grace</span>
          <span className="mt-1 text-[0.56rem] font-medium uppercase tracking-[0.32em]">Consulting</span>
        </span>
      </span>
    );
  }

  return (
    <span role="img" aria-label="Ciera Grace Consulting" className={cn("inline-flex flex-col items-center", ink, className)}>
      <Monogram tone={tone} className="h-20 w-auto" />
      <span aria-hidden="true" className="mt-1 font-serif text-4xl font-semibold tracking-tight">
        Ciera Grace
      </span>
      <span aria-hidden="true" className="mt-2 text-xs font-medium uppercase tracking-[0.42em]">
        Consulting
      </span>
    </span>
  );
}
