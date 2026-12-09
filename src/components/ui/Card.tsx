import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface CardProps {
  children: ReactNode;
  /** Optional serif heading inside the card. */
  title?: ReactNode;
  /** Right side of the heading row (link, badge, small button). */
  action?: ReactNode;
  /** Inner padding. "none" for tables that run edge to edge. Default "md". */
  padding?: "none" | "sm" | "md" | "lg";
  className?: string;
  id?: string;
}

const PAD = { none: "", sm: "p-3 sm:p-4", md: "p-4 sm:p-6", lg: "p-6 sm:p-8" };

/** Cream surface with a soft border and shadow. The base container for all content. */
export function Card({ children, title, action, padding = "md", className, id }: CardProps) {
  return (
    <section id={id} className={cn("rounded-xl border border-blush-deep bg-cream shadow-card", PAD[padding], className)}>
      {(title || action) && (
        <div className={cn("mb-4 flex flex-wrap items-baseline justify-between gap-2", padding === "none" && "px-4 pt-4 sm:px-6 sm:pt-6")}>
          {title && <h2 className="text-2xl font-semibold leading-tight text-wine">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
