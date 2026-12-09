import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { MATERIAL_ORDER_STATUS_LABELS, type MaterialOrderStatus } from "@/data/types";

const TONE: Record<MaterialOrderStatus, BadgeTone> = { draft: "neutral", ordered: "gold", delivered: "sage" };

export function OrderStatus({ status }: { status: MaterialOrderStatus }) {
  return <Badge tone={TONE[status]}>{MATERIAL_ORDER_STATUS_LABELS[status]}</Badge>;
}
