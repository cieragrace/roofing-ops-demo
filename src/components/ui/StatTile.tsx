import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface StatTileProps {
  /** Small caps label above the value. */
  label: string;
  /** The big number or amount. */
  value: ReactNode;
  /** One short line under the value. */
  hint?: ReactNode;
  /** Required: every stat drills into its list. */
  href: string;
  /** light: cream card on the blush page. dark: for the wine dashboard panel. */
  tone?: "light" | "dark";
  /** Extra content under the hint (for example a split bar). Must not contain links. */
  children?: ReactNode;
  className?: string;
}

/** A clickable stat. The whole tile is one link. */
export function StatTile({ label, value, hint, href, tone = "light", children, className }: StatTileProps) {
  const dark = tone === "dark";
  return (
    <Link
      href={href}
      className={cn(
        "group block rounded-xl border p-4 transition-colors sm:p-5",
        dark
          ? "border-white/10 bg-white/[0.045] hover:bg-white/[0.09]"
          : "border-blush-deep bg-cream shadow-card hover:border-rose",
        className,
      )}
    >
      <p className={cn("text-[0.68rem] font-medium uppercase tracking-[0.18em]", dark ? "text-gold-soft" : "text-gold-deep")}>
        {label}
      </p>
      <p className={cn("tabular mt-1.5 font-serif text-[2rem] font-semibold leading-none sm:text-4xl", dark ? "text-blush" : "text-wine")}>
        {value}
      </p>
      {hint && <p className={cn("mt-2 text-sm", dark ? "text-blush/70" : "text-ink-soft")}>{hint}</p>}
      {children}
    </Link>
  );
}
