import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shell/PageHeader";
import { cn } from "@/lib/cn";

const TABS = [
  { id: "inventory", href: "/inventory/", label: "Inventory" },
  { id: "costs", href: "/materials/", label: "Material costs" },
] as const;

/** Page title and the two tabs. Each tab is its own route, so a link can open either one directly. */
export function InventoryHeader({ tab, actions, subtitle }: { tab: (typeof TABS)[number]["id"]; actions?: ReactNode; subtitle: string }) {
  return (
    <>
      <PageHeader title="Inventory & Material Costs" subtitle={subtitle} actions={actions} />
      <nav aria-label="Inventory and material costs" className="no-print -mt-2 mb-6 flex gap-6 border-b border-blush-deep">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.href}
            aria-current={t.id === tab ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-0.5 text-[0.95rem] font-medium",
              t.id === tab ? "border-gold text-wine" : "border-transparent text-ink-soft hover:text-wine",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
