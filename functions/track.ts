// Étape 7 — Suivi de commande public (/track). POST {id} → état d'une commande.
// Ne sort JAMAIS d'info sensible (email, adresse, notes) : uniquement le statut,
// le montant, la méthode de livraison et les dates. La route OSRM reste privée.
import { getOrder } from "./_lib/orders";

const ID_RE = /^VL-\d+$/i;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export async function onRequestPost({ request, env }: any): Promise<Response> {
  let body: { id?: unknown } = {};
  try {
    body = (await request.json()) as { id?: unknown };
  } catch {
    return json({ ok: false, error: "bad_json" }, 400);
  }
  const id = String(body.id ?? "").trim().toUpperCase();
  if (!ID_RE.test(id)) return json({ ok: false, error: "bad_id" }, 400);

  const order = await getOrder(env, id);
  if (!order) return json({ ok: false, error: "not_found" }, 404);

  const STATUS_LABEL: Record<string, string> = {
    pending_payment: "Pending payment",
    paid: "Paid",
    at_warehouse: "At warehouse",
    in_transit: "In transit",
    delivered: "Delivered",
    delivery_failed: "Delivery failed",
    expired: "Expired",
    cancelled: "Cancelled",
  };

  return json({
    ok: true,
    id: order.id,
    status: order.status,
    statusLabel: STATUS_LABEL[order.status] ?? order.status,
    totalAud: order.totalAud,
    itemCount: order.items?.length ?? 0,
    deliveryMethod: order.deliveryMethod ?? "",
    warehouseCity: order.warehouseCity ?? "",
    paymentMethod: order.paymentMethod ?? null,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  });
}