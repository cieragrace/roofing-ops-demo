import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Where a column goes in the two-line phone card:
 *  - "title":    line 1, after the primary column (the main text)
 *  - "aside":    right end of line 1 (a status badge or a small button)
 *  - "meta":     line 2, muted, joined with a middle dot, cut with an ellipsis if too long
 *  - "trailing": right end of line 2 (an amount or a status)
 *  - "hidden":   table only
 */
export type MobileSlot = "title" | "aside" | "meta" | "trailing" | "hidden";

export interface Column<T> {
  /** Unique key; also used to match `footer` cells. */
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** The row's title: bold in the table, the start of the phone card, and the link when `rowHref` is set. */
  primary?: boolean;
  /**
   * Phone card placement. Default: the last right-aligned column is "trailing",
   * everything else is "meta". Right-aligned meta columns show their header as a label.
   */
  mobile?: MobileSlot;
  /**
   * Label shown before the value in the phone card: `true` for the header, or a shorter string.
   * Default: right-aligned "meta" columns show their header.
   */
  mobileLabel?: boolean | string;
  /** Extra classes for the column's table cells, header included (for example "hidden lg:table-cell"). */
  className?: string;
  /** Label for this column's total in the phone footer. Default: the header; `false` hides it (the value still reads in order). */
  footerLabel?: string | false;
}

/** Links inside cells get a 40px hit area without changing how they look. The stretched row link (data-row) is left alone. */
const CELL_LINKS = "[&_a:not([data-row])]:-my-2.5 [&_a:not([data-row])]:inline-block [&_a:not([data-row])]:py-2.5";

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
 * A real <table> from 640px up (ids and amounts never wrap; give long-text columns room by hiding
 * minor ones below 1024px with `className: "hidden lg:table-cell"`); compact two-line cards below 640px (never scrolls sideways).
 * Card line 1 is the primary column plus any "title" columns; line 2 is the muted
 * "meta" columns with one "trailing" amount or status at the right.
 * With `rowHref` the whole row is clickable through a stretched link on the
 * primary cell. Pick one kind of target per table: a row link, or links inside
 * cells, never both. A button in a row-link table needs `className="relative z-10"`.
 */
export function DataTable<T>({ columns, rows, rowKey, rowHref, caption, footer, empty, className }: DataTableProps<T>) {
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const others = columns.filter((c) => c !== primary);
  const defaultTrailing = others.some((c) => c.mobile === "trailing") ? undefined : others.findLast((c) => c.align === "right" && !c.mobile);
  const slot = (c: Column<T>): MobileSlot => c.mobile ?? (c === defaultTrailing ? "trailing" : "meta");
  const inSlot = (s: MobileSlot) => others.filter((c) => slot(c) === s);
  const [titles, asides, metas, trailing] = [inSlot("title"), inSlot("aside"), inSlot("meta"), inSlot("trailing")];
  const labelled = (c: Column<T>, row: T) => {
    const label = c.mobileLabel ?? (c.align === "right" && slot(c) === "meta");
    return (
      <>
        {label && <span className="font-normal text-ink-soft">{label === true ? c.header : label} </span>}
        {c.cell(row)}
      </>
    );
  };

  if (!rows.length) {
    return <p className={cn("rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft", className)}>{empty ?? "Nothing to show."}</p>;
  }

  return (
    <div className={className}>
      {/* Table, 640px and up. It scrolls inside its card rather than widening the page. */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-blush-deep text-left text-[0.68rem] uppercase tracking-[0.14em] text-ink-soft">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn("whitespace-nowrap px-3 py-2.5 font-medium first:pl-4 last:pr-4 sm:first:pl-6 sm:last:pr-6", c.align === "right" && "text-right", c.className)}>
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
                        c.align === "right" && "tabular whitespace-nowrap text-right",
                        c === primary && "whitespace-nowrap font-medium text-ink",
                        CELL_LINKS,
                        c.className,
                      )}
                    >
                      {c === primary && href ? (
                        <Link href={href} data-row className="text-wine after:absolute after:inset-0 hover:underline">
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
                  <td key={c.key} className={cn("whitespace-nowrap px-3 py-3 first:pl-4 last:pr-4 sm:first:pl-6 sm:last:pr-6", c.align === "right" && "tabular text-right", c.className)}>
                    {footer[c.key] ?? null}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Two-line cards, under 640px */}
      <ul className="divide-y divide-blush-deep/70 sm:hidden" aria-label={caption}>
        {rows.map((row) => {
          const href = rowHref?.(row);
          return (
            <li key={rowKey(row)} className={cn("relative px-4 py-2.5", CELL_LINKS)}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 text-[0.95rem] font-medium leading-snug text-ink">
                  {href ? (
                    <Link href={href} data-row className="text-wine after:absolute after:inset-0">
                      {primary.cell(row)}
                    </Link>
                  ) : (
                    primary.cell(row)
                  )}
                  {titles.map((c) => (
                    <span key={c.key} className="font-normal">
                      {" · "}
                      {labelled(c, row)}
                    </span>
                  ))}
                </p>
                {asides.length > 0 && (
                  <div className="flex shrink-0 items-center gap-2 text-sm">
                    {asides.map((c) => (
                      <span key={c.key}>{c.cell(row)}</span>
                    ))}
                  </div>
                )}
              </div>
              {(metas.length > 0 || trailing.length > 0) && (
                <div className="mt-0.5 flex items-baseline justify-between gap-3 text-sm">
                  <p className="min-w-0 truncate text-ink-soft">
                    {metas.map((c, i) => (
                      <span key={c.key}>
                        {i > 0 && " · "}
                        {labelled(c, row)}
                      </span>
                    ))}
                  </p>
                  {trailing.length > 0 && (
                    <div className="tabular flex shrink-0 items-center gap-2 text-ink">
                      {trailing.map((c) => (
                        <span key={c.key}>{labelled(c, row)}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {footer && (
          <li className="px-4 py-3">
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-sm">
              {columns
                .filter((c) => footer[c.key] != null)
                .map((c) => (
                  <div key={c.key} className="contents">
                    <dt className={c === primary || c.footerLabel === false ? "sr-only" : "text-ink-soft"}>{c.footerLabel || c.header}</dt>
                    <dd className={cn("tabular font-semibold text-ink", c === primary ? "col-span-2 mb-0.5" : c.footerLabel === false ? "col-span-2" : "text-right")}>{footer[c.key]}</dd>
                  </div>
                ))}
            </dl>
          </li>
        )}
      </ul>
    </div>
  );
}
