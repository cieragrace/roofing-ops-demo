import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Column<T> {
  /** Unique key; also used to match `footer` cells. */
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** The row's title: bold in the table, the heading of the phone card, and the link when `rowHref` is set. */
  primary?: boolean;
  /** Leave this column out of the phone card. */
  hideOnMobile?: boolean;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Makes each row (table) and each card (phone) a link. */
  rowHref?: (row: T) => string;
  /** Accessible table name (visually hidden). */
  caption: string;
  /** Totals row: content per column key. */
  footer?: Partial<Record<string, ReactNode>>;
  /** Shown when there are no rows. */
  empty?: ReactNode;
  className?: string;
}

/**
 * A real <table> from 640px up; stacked cards below 640px (never scrolls sideways).
 * With `rowHref` the whole row is clickable through a stretched link on the
 * primary cell. Buttons inside other cells need `className="relative z-10"`.
 */
export function DataTable<T>({ columns, rows, rowKey, rowHref, caption, footer, empty, className }: DataTableProps<T>) {
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const rest = columns.filter((c) => c !== primary && !c.hideOnMobile);

  if (!rows.length) {
    return <p className={cn("rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft", className)}>{empty ?? "Nothing to show."}</p>;
  }

  return (
    <div className={className}>
      {/* Table, 640px and up */}
      <div className="hidden sm:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-blush-deep text-left text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn("px-3 py-2.5 font-medium first:pl-4 last:pr-4 sm:first:pl-6 sm:last:pr-6", c.align === "right" && "text-right")}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const href = rowHref?.(row);
              return (
                <tr key={rowKey(row)} className={cn("relative border-b border-blush-deep/70 last:border-b-0", href && "hover:bg-blush/60")}>
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "px-3 py-3 align-middle first:pl-4 last:pr-4 sm:first:pl-6 sm:last:pr-6",
                        c.align === "right" && "tabular text-right",
                        c === primary && "font-medium text-ink",
                        c.className,
                      )}
                    >
                      {c === primary && href ? (
                        <Link href={href} className="text-wine after:absolute after:inset-0 hover:underline">
                          {c.cell(row)}
                        </Link>
                      ) : (
                        c.cell(row)
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          {footer && (
            <tfoot>
              <tr className="border-t-2 border-blush-deep font-semibold text-ink">
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-3 py-3 first:pl-4 last:pr-4 sm:first:pl-6 sm:last:pr-6", c.align === "right" && "tabular text-right")}>
                    {footer[c.key] ?? null}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Stacked cards, under 640px */}
      <ul className="divide-y divide-blush-deep/70 sm:hidden" aria-label={caption}>
        {rows.map((row) => {
          const href = rowHref?.(row);
          return (
            <li key={rowKey(row)} className="relative px-4 py-3.5">
              <p className="font-medium text-ink">
                {href ? (
                  <Link href={href} className="text-wine after:absolute after:inset-0">
                    {primary.cell(row)}
                  </Link>
                ) : (
                  primary.cell(row)
                )}
              </p>
              <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                {rest.map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-ink-soft">{c.header}</dt>
                    <dd className="tabular text-right text-ink">{c.cell(row)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
        {footer && (
          <li className="px-4 py-3.5">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm font-semibold">
              {columns
                .filter((c) => footer[c.key] != null)
                .map((c) => (
                  <div key={c.key} className="contents">
                    <dt>{c === primary ? "" : c.header}</dt>
                    <dd className={cn("tabular", c === primary ? "col-span-2" : "text-right")}>{footer[c.key]}</dd>
                  </div>
                ))}
            </dl>
          </li>
        )}
      </ul>
    </div>
  );
}
