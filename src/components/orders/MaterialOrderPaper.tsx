import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/shell/Logo";
import { COMPANY, SUPPLIER } from "@/data/company";
import { MATERIAL_ORDER_STATUS_LABELS, type MaterialOrder, type MaterialOrderStatus } from "@/data/types";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { ORDER_SECTIONS, orderSquaresFor, type OrderTotals } from "@/lib/smart-order";

/** Everything the printed form shows. A saved order row fits; so does an unsaved preview. */
export interface PaperOrder extends Omit<MaterialOrder, "id" | "number" | "status">, OrderTotals {
  /** Null until the order is saved. */
  number: string | null;
  status: MaterialOrderStatus | null;
  jobNumber: string | null;
}

const LABEL = "font-sans text-[0.65rem] font-medium uppercase tracking-[0.16em] text-ink-soft";
const STAMP: Record<MaterialOrderStatus, string> = {
  draft: "border-ink-soft text-ink-soft",
  ordered: "border-gold-deep text-gold-deep",
  delivered: "border-sage text-sage",
};

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className={LABEL}>{label}</dt>
      <dd className="tabular mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  );
}

const lf = (n: number) => `${formatNumber(n, n % 1 ? 1 : 0)} LF`;

/** The Material Order Form: a white letter page for the supplier, then the crew block. */
export function MaterialOrderPaper({ order }: { order: PaperOrder }) {
  const sections = ORDER_SECTIONS.map((s) => ({ ...s, lines: order.lines.filter((l) => s.categories.includes(l.category)) })).filter((s) => s.lines.length);
  const orderSquares = orderSquaresFor(order.squares, order.wastePct);
  const roof: [string, string][] = [
    ["Roof size", `${formatNumber(order.squares, order.squares % 1 ? 1 : 0)} sq`],
    ["Pitch", `${order.pitch}/12`],
    ["Waste", `${formatNumber(order.wastePct, order.wastePct % 1 ? 1 : 0)}%`],
    ["Squares ordered", `${formatNumber(orderSquares, orderSquares % 1 ? 2 : 0)} sq`],
    ["Ridges and hips", lf(order.ridgeLf + order.hipLf)],
    ["Valleys", lf(order.valleysLf)],
    ["Rakes", lf(order.rakesLf)],
    ["Eaves", lf(order.eavesLf)],
    ["Step flashing", lf(order.stepFlashingLf)],
  ];

  return (
    <article
      aria-label={order.number ? `Material order ${order.number}` : "Material order preview"}
      className="mx-auto w-full max-w-[8.5in] rounded-sm bg-white p-5 text-ink shadow-card sm:min-h-[11in] sm:p-12 print:min-h-0 print:max-w-none print:p-0 print:shadow-none"
    >
      {/* The order goes to the supplier, so the supplier is the addressee at the top. */}
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5 border-b border-blush-deep pb-6">
        <div className="min-w-0">
          <p className={LABEL}>Supplier</p>
          <p className="mt-1 font-serif text-[1.75rem] font-semibold leading-tight text-ink sm:text-[2rem]">{SUPPLIER.name}</p>
          <address className="mt-1.5 text-sm not-italic leading-relaxed text-ink-soft">
            {SUPPLIER.address}, {SUPPLIER.cityLine}
            <br />
            {SUPPLIER.phone} · {SUPPLIER.email}
          </address>
        </div>
        <div className="text-left sm:text-right">
          <h1 className="text-4xl font-semibold leading-none text-wine">Material Order</h1>
          <p className="tabular mt-1.5 text-sm font-medium text-ink" data-testid="order-number">{order.number ?? "Preview, not saved"}</p>
          {order.status && (
            <p className={`mt-2 inline-block rounded border px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.22em] ${STAMP[order.status]}`}>
              {MATERIAL_ORDER_STATUS_LABELS[order.status]}
            </p>
          )}
        </div>
      </header>

      <section className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className={LABEL}>Ordered by</h2>
          <p className="mt-1 font-medium">{COMPANY.name}</p>
          <address className="mt-0.5 text-sm not-italic leading-relaxed text-ink-soft">
            {COMPANY.address}, {COMPANY.cityLine}
            <br />
            {COMPANY.phone}
          </address>
        </div>
        <div>
          <h2 className={LABEL}>{order.delivery ? "Ship to" : "Will call for job"}</h2>
          <p className="mt-1 font-medium">{order.address || "No job address"}</p>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">
            {order.customer || "No customer name"}
            <br />
            {order.delivery ? "Supplier delivery to the job site" : `Pickup at the ${SUPPLIER.name} yard`}
          </p>
        </div>
      </section>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-blush-deep py-4 sm:grid-cols-4">
        <Meta label="Order date">{formatDate(order.createdOn)}</Meta>
        <Meta label={order.delivery ? "Deliver on" : "Pickup on"}>{formatDate(order.deliveryDate)}</Meta>
        <Meta label="Job">
          {order.jobId && order.jobNumber ? (
            <Link href={`/jobs/${order.jobId}/`} className="text-wine hover:underline">
              {order.jobNumber}
            </Link>
          ) : (
            "No job"
          )}
        </Meta>
        <Meta label="Roof">
          {formatNumber(order.squares, order.squares % 1 ? 1 : 0)} sq · {order.pitch}/12
        </Meta>
      </dl>

      {order.delivery && (
        <p className="mt-4 text-sm">
          <span className="font-medium">Delivery instructions: </span>
          <span className={order.instructions ? "" : "text-ink-soft"}>{order.instructions || "None given."}</span>
        </p>
      )}

      {sections.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-blush-deep px-4 py-8 text-center text-sm text-ink-soft">This order has no materials yet.</p>
      ) : (
        <table className="mt-4 w-full border-collapse text-sm">
          <caption className="sr-only">Materials to order, by section</caption>
          <thead>
            <tr className="border-b border-ink/30 text-left text-[0.65rem] uppercase tracking-[0.14em] text-ink-soft">
              <th scope="col" className="py-2 pr-2 font-medium">Item</th>
              <th scope="col" className="px-2 py-2 text-right font-medium">Qty</th>
              <th scope="col" className="hidden px-2 py-2 text-right font-medium sm:table-cell">Unit price</th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          {sections.map((s) => (
            <tbody key={s.title} className="break-inside-avoid">
              <tr>
                <th colSpan={4} scope="colgroup" className="pb-1 pt-4 text-left font-serif text-lg font-semibold text-wine">{s.title}</th>
              </tr>
              {s.lines.map((l, i) => (
                <tr key={`${l.itemId}-${i}`} className="border-b border-blush-deep/80 align-top">
                  <td className="py-2 pr-2">{l.description}</td>
                  <td className="tabular whitespace-nowrap px-2 py-2 text-right">
                    {formatNumber(l.qty)} <span className="text-ink-soft">{l.unit}</span>
                  </td>
                  <td className="tabular hidden px-2 py-2 text-right sm:table-cell">{formatMoney(l.unitCents)}</td>
                  <td className="tabular py-2 pl-2 text-right">{formatMoney(l.qty * l.unitCents)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      )}

      <dl className="mt-5 ml-auto w-full max-w-xs break-inside-avoid text-sm">
        <div className="flex justify-between py-1">
          <dt className="text-ink-soft">Materials subtotal</dt>
          <dd className="tabular">{formatMoney(order.materialsCents)}</dd>
        </div>
        <div className="flex justify-between py-1">
          <dt className="text-ink-soft">Sales tax ({formatPercent(order.taxBp / 10000, order.taxBp % 100 ? 1 : 0)})</dt>
          <dd className="tabular">{formatMoney(order.taxCents)}</dd>
        </div>
        <div className="flex justify-between py-1">
          <dt className="text-ink-soft">{order.delivery ? "Delivery fee" : "Delivery (will call)"}</dt>
          <dd className="tabular">{formatMoney(order.deliveryCents)}</dd>
        </div>
        <div className="mt-1 flex items-baseline justify-between border-t-2 border-wine pt-2">
          <dt className="font-medium">Order total</dt>
          <dd className="tabular font-serif text-3xl font-semibold text-wine" data-testid="paper-total">{formatMoney(order.totalCents)}</dd>
        </div>
      </dl>

      <section className="mt-8 break-inside-avoid border-t border-blush-deep pt-4">
        <h2 className={LABEL}>Additional items and notes for the yard</h2>
        <p className={`mt-1 whitespace-pre-line text-sm ${order.notes ? "" : "text-ink-soft"}`}>{order.notes || "None."}</p>
      </section>

      <section className="mt-6 break-inside-avoid border-t border-blush-deep pt-4">
        <h2 className="font-serif text-lg font-semibold text-wine">Crew info</h2>
        <div className="mt-2 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className={LABEL}>Crew notes</h3>
            <p className={`mt-1 whitespace-pre-line text-sm ${order.crewNotes ? "" : "text-ink-soft"}`}>{order.crewNotes || "None."}</p>
          </div>
          <div>
            <h3 className={LABEL}>Roof measurements</h3>
            <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-sm">
              {roof.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-ink-soft">{label}</dt>
                  <dd className="tabular text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <footer className="mt-10 flex items-center gap-3 border-t border-blush-deep pt-4 text-xs text-ink-soft">
        <Logo variant="mark" className="[&_svg]:h-7" />
        <p>
          Ordered by {COMPANY.name} · demo document. {SUPPLIER.name} and every price are fictional.
        </p>
      </footer>
    </article>
  );
}
