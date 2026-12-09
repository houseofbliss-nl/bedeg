// Étape 6 — Backend de la page admin /op-<slug>.
// Toutes les actions passent par ce fichier : elles exigent `?slug=` == OP_SLUG
// (env secret posé sur Pages — même valeur que la constante client). Aucune
// donnée sensible ne sort sans ce contrôle.
//  - GET  orders        → liste des commandes (récentes d'abord)
//  - GET  conversations → liste `chat-index:` (aperçu façon WhatsApp)
//  - GET  history       → historique + meta + typing d'UNE conversation
//  - POST status        → change le statut d'une commande (+ bulle vers le client)
//  - POST reply         → renvoie le bouton ↩️ Reply dans Telegram (l'admin répond)
//  - POST purge         → purge une conversation
import { sendTelegram, replyButtonMarkup } from "../_lib/telegram";
import { listOrders, getOrder, orderKey } from "../_lib/orders";

const ID_RE = /^[A-Za-z0-9_-]{6,128}$/;
const CHAT_INDEX_PREFIX = "chat-index:";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

// Écriture KV via la route /store-order du DO (binding worker = budget KV).
async function kvPutWorker(env: any, key: string, value: string, expirationTtl?: number): Promise<boolean> {
  try {
    const stub = env.CHAT_ROOM.idFromName("chat:store");
    const res = await env.CHAT_ROOM.get(stub).fetch("https://internal/store-order", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, value, expirationTtl: expirationTtl ?? 0 }),
    });
    return res.status === 200;
  } catch {
    return false;
  }
}

async function pushToChat(env: any, clientId: string, text: string): Promise<boolean> {
  try {
    const stub = env.CHAT_ROOM.idFromName("chat:" + clientId);
    const res = await env.CHAT_ROOM.get(stub).fetch("https://internal/push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    return res.status === 200;
  } catch {
    return false;
  }
}

export async function onRequest({ request, env }: any): Promise<Response> {
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug") ?? "").trim();
  const secret = String(env.OP_SLUG ?? "").trim();
  if (!secret || slug !== secret) {
    return json({ ok: false, error: "forbidden" }, 403);
  }

  const action = url.searchParams.get("action") ?? "";

  // ── GET orders ───────────────────────────────────────────────────────────
  if (request.method === "GET" && action === "orders") {
    try {
      const orders = await listOrders(env);
      return json({
        ok: true,
        orders: orders.map((o) => ({
          id: o.id,
          status: o.status,
          email: o.email ?? "",
          visitorLabel: o.visitorLabel ?? "",
          totalAud: o.totalAud,
          items: o.items?.length ?? 0,
          deliveryMethod: o.deliveryMethod ?? "",
          warehouseCity: o.warehouseCity ?? "",
          paymentMethod: o.paymentMethod ?? null,
          clientId: o.clientId ?? null,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt,
        })),
      });
    } catch (e) {
      console.error("[op] list orders KO " + String(e?.message ?? e));
      return json({ ok: false, error: "list_failed" }, 500);
    }
  }

  // ── GET conversations ────────────────────────────────────────────────────
  if (request.method === "GET" && action === "conversations") {
    try {
      const out: Array<Record<string, unknown>> = [];
      const kv = env.VAPORLANE_ORDERS as { list(o: { prefix: string }): Promise<{ keys: Array<{ name: string }> }> };
      const page = await kv.list({ prefix: CHAT_INDEX_PREFIX });
      for (const k of page.keys) {
        const raw = await env.VAPORLANE_ORDERS.get(k.name).catch(() => null);
        if (!raw) continue;
        try {
          out.push(JSON.parse(raw));
        } catch {
          /* entrée corrompue ignorée */
        }
      }
      out.sort((a, b) =>
        String(a.updatedAt ?? "") < String(b.updatedAt ?? "") ? 1 : -1,
      );
      return json({ ok: true, conversations: out });
    } catch (e) {
      console.error("[op] list conversations KO " + String(e?.message ?? e));
      return json({ ok: false, error: "list_failed" }, 500);
    }
  }

  // ── GET history ──────────────────────────────────────────────────────────
  if (request.method === "GET" && action === "history") {
    const clientId = url.searchParams.get("clientId") ?? "";
    if (!ID_RE.test(clientId)) return json({ ok: false, error: "bad_clientId" }, 400);
    try {
      const stub = env.CHAT_ROOM.idFromName("chat:" + clientId);
      const res = await env.CHAT_ROOM.get(stub).fetch("https://internal/history");
      if (res.status !== 200) return json({ ok: false, error: "history_failed" }, 502);
      return json({ ok: true, ...(await res.json()) });
    } catch (e) {
      console.error("[op] history KO " + String(e?.message ?? e));
      return json({ ok: false, error: "history_failed" }, 500);
    }
  }

  // POSTs à l'intérieur du même fichier : le corps JSON est prêt pour les 3 actions.
  if (request.method === "POST") {
    let body: Record<string, unknown> = {};
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return json({ ok: false, error: "bad_json" }, 400);
    }

    // ── POST status : change le statut + informe le client (bulle) ──
    if (action === "status") {
      const id = String(body.id ?? "").trim().toUpperCase();
      const status = String(body.status ?? "").trim();
      const STATUSES = [
        "pending_payment", "paid", "at_warehouse", "in_transit",
        "delivered", "delivery_failed", "expired", "cancelled",
      ];
      if (!id.startsWith("VL-") || !id.replace("VL-", "").match(/^\d+$/)) {
        return json({ ok: false, error: "bad_id" }, 400);
      }
      if (!STATUSES.includes(status)) return json({ ok: false, error: "bad_status" }, 400);
      const order = await getOrder(env, id);
      if (!order) return json({ ok: false, error: "not_found" }, 404);
      order.status = status;
      order.updatedAt = new Date().toISOString();
      const okWrite = await kvPutWorker(env, orderKey(order.id), JSON.stringify(order));
      if (!okWrite) return json({ ok: false, error: "write_failed" }, 502);
      // Bulle côté CLIENT (si le chat existe) + notif Telegram interne.
      const label = STATUS_LABEL[status as keyof typeof STATUS_LABEL] ?? status;
      if (order.clientId && ID_RE.test(order.clientId)) {
        await pushToChat(env, order.clientId, `🛒 ${order.id} — status: ${label}.`);
      }
      await sendTelegram(env, `📦 ${order.id} → ${label} (by admin)`);
      return json({ ok: true, id: order.id, status: order.status });
    }

    // ── POST reply : renvoie le bouton ↩️ Reply à l'admin dans Telegram ──
    if (action === "reply") {
      const clientId = String(body.clientId ?? "");
      if (!ID_RE.test(clientId)) return json({ ok: false, error: "bad_clientId" }, 400);
      const label = String(body.label ?? "").slice(0, 80);
      const markup = replyButtonMarkup(clientId);
      if (!markup) return json({ ok: false, error: "too_short" }, 400);
      const sent = await sendTelegram(
        env,
        `💬 Reply to ${label || clientId.slice(0, 10)} — tap the button below, then type.`,
        undefined,
        markup,
      );
      return sent.ok ? json({ ok: true }) : json({ ok: false, error: "telegram_failed" }, 502);
    }

    // ── POST purge : vide une conversation ──
    if (action === "purge") {
      const clientId = String(body.clientId ?? "");
      if (!ID_RE.test(clientId)) return json({ ok: false, error: "bad_clientId" }, 400);
      try {
        const stub = env.CHAT_ROOM.idFromName("chat:" + clientId);
        const res = await env.CHAT_ROOM.get(stub).fetch("https://internal/purge", { method: "POST" });
        if (res.status !== 200) return json({ ok: false, error: "purge_failed" }, 502);
        return json({ ok: true, clientId });
      } catch (e) {
        console.error("[op] purge KO " + String(e?.message ?? e));
        return json({ ok: false, error: "purge_failed" }, 500);
      }
    }
  }

  // GET whoami (test simple d'accès) — tout le reste = méconnu.
  if (request.method === "GET" && action === "whoami") {
    return json({ ok: true, code: "vaporlane-op" });
  }
  return json({ ok: false, error: "unknown_action" }, 400);
}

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