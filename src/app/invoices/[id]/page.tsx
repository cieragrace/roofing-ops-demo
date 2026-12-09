import type { Metadata } from "next";
import { InvoiceDocument } from "@/components/invoices/InvoiceDocument";
import { invoices } from "@/data/invoices";

// Static export: pages come from the TS seed data; content is queried by id in the browser.
export const dynamicParams = false;

export function generateStaticParams() {
  return invoices.map((row) => ({ id: row.id }));
}

export async function generateMetadata({ params }: PageProps<"/invoices/[id]">): Promise<Metadata> {
  const { id } = await params;
  const inv = invoices.find((i) => i.id === id);
  return { title: inv ? `Invoice ${inv.number}` : "Invoice" };
}

export default async function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  const { id } = await params;
  return <InvoiceDocument id={id} />;
}
