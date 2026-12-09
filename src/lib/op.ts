// Étape 6 — Accès admin /op-<slug>. Le slug est la seule protection (page
// secrète, même logique que la prod VapeSpot) : la valeur ici DOIT correspondre
// à l'env OP_SLUG posé côté Pages (elle y est aussi portée pour l'API).
export const OP_SLUG = "op-vaporlane";

export interface OpOrder {
  id: string;
  status: string;
  email: string;
  visitorLabel: string;
  totalAud: number;
  items: number;
  deliveryMethod: string;
  warehouseCity: string;
  paymentMethod: string | null;
  clientId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OpConversation {
  clientId: string;
  label: string;
  email: string;
  orderNumber: string;
  returning?: boolean;
  lastText: string;
  lastFrom: string;
  unread: number;
  updatedAt: string;
}

const api = `?slug=${OP_SLUG}`;

async function read<T>(action: string, extra = ""): Promise<T> {
  const res = await fetch(`/op/api${api}&action=${action}${extra}`);
  if (!res.ok) throw new Error("op api " + res.status);
  return (await res.json()) as T;
}

export async function getOrders(): Promise<OpOrder[]> {
  const r = await read<{ orders: OpOrder[] }>("orders");
  return r.orders;
}

export async function getConversations(): Promise<OpConversation[]> {
  const r = await read<{ conversations: OpConversation[] }>("conversations");
  return r.conversations;
}

export async function getHistory(clientId: string): Promise<{ messages: unknown[]; meta: Record<string, unknown> | null; clientTyping: boolean }> {
  return await read<any>("history", `&clientId=${encodeURIComponent(clientId)}`);
}

export async function setOrderStatus(id: string, status: string): Promise<void> {
  await fetch(`/op/api${api}&action=status`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, status }),
  });
}

export async function replyTo(clientId: string, label: string): Promise<void> {
  await fetch(`/op/api${api}&action=reply`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clientId, label }),
  });
}

export async function purgeConversation(clientId: string): Promise<void> {
  await fetch(`/op/api${api}&action=purge`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clientId }),
  });
}

export const OP_STATUSES: Array<{ key: string; label: string; color: string }> = [
  { key: "pending_payment", label: "Pending payment", color: "text-[#D4AF37]" },
  { key: "paid", label: "Paid", color: "text-[#FFC72C]" },
  { key: "at_warehouse", label: "At warehouse", color: "text-[#7DD3FC]" },
  { key: "in_transit", label: "In transit", color: "text-[#86EFAC]" },
  { key: "delivered", label: "Delivered", color: "text-[#22C55E]" },
  { key: "delivery_failed", label: "Delivery failed", color: "text-[#F87171]" },
  { key: "expired", label: "Expired", color: "text-[#F87171]" },
  { key: "cancelled", label: "Cancelled", color: "text-[#9CA3AF]" },
];

export function opStatusLabel(key: string): { label: string; color: string } {
  return OP_STATUSES.find((s) => s.key === key) ?? { label: key, color: "" };
}