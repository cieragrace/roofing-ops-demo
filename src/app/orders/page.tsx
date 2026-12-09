import type { Metadata } from "next";
import { OrdersList } from "@/components/orders/OrdersList";
import { PageHeader } from "@/components/shell/PageHeader";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Smart Orders" };

export default function OrdersPage() {
  return (
    <>
      <PageHeader
        title="Smart Orders"
        subtitle="Supplier material orders built from roof measurements. Open one to see the printed order form."
        actions={<ButtonLink href="/orders/new/">New Smart Order</ButtonLink>}
      />
      <OrdersList />
    </>
  );
}
