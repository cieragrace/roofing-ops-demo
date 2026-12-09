import type { Metadata } from "next";
import { MaterialOrderDocument } from "@/components/orders/MaterialOrderDocument";
import { materialOrders } from "@/data/materialOrders";

// Static export: one page per sample order in the seed. Orders saved in the
// session open through /orders/view/?id= instead (see orderHref).
export const dynamicParams = false;

export function generateStaticParams() {
  return materialOrders.map((o) => ({ id: o.id }));
}

export async function generateMetadata({ params }: PageProps<"/orders/[id]">): Promise<Metadata> {
  const { id } = await params;
  const order = materialOrders.find((o) => o.id === id);
  return { title: order ? `Material Order ${order.number}` : "Material Order" };
}

export default async function OrderPage({ params }: PageProps<"/orders/[id]">) {
  const { id } = await params;
  return <MaterialOrderDocument id={id} />;
}
