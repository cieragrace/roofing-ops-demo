import Link from "next/link";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  /** One line under the title. */
  subtitle?: ReactNode;
  /** Show the back link. Default true. */
  back?: boolean;
  /** Where the back link goes. Default "/". */
  backHref?: string;
  /** Back link text (without the arrow). Default "Dashboard". */
  backLabel?: string;
  /** Buttons shown to the right of the title (wraps below on phones). */
  actions?: ReactNode;
}

/** Standard page top: "← Dashboard" link, serif title, optional subtitle and actions. */
export function PageHeader({ title, subtitle, back = true, backHref = "/", backLabel = "Dashboard", actions }: PageHeaderProps) {
  return (
    <div className="mb-6 sm:mb-8">
      {back && (
        <Link href={backHref} className="no-print inline-flex min-h-10 items-center gap-1.5 rounded text-sm font-medium text-wine hover:text-wine-dark hover:underline">
          <span aria-hidden="true">←</span> {backLabel}
        </Link>
      )}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-tight text-wine sm:text-[2.5rem]">{title}</h1>
          {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-soft sm:text-base">{subtitle}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
