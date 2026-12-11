// ÉTAPE 6 — endpoint qui archive la souscription Web Push du client.
// Le widget POSTe après autorisation (modale « Activer ») : {subscription} +
// clientId en query (+ email optionnel). On stocke `push:<clientId>` dans le KV
// VAPORLANE_ORDERS (namespace CHAT_INDEX du DO).
//
// ⚠️ QUOTA KV FREE : le binding Pages Function est épuisé → on écrit via la route
// /store-order du Worker vaporlane-orders-do (binding CHAT_INDEX du DO), qui
// partage le MÊME namespace KV mais un budget indépendant (cf. checkout.ts).

const ID_RE = /^[A-Za-z0-9_-]{6,128}$/;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const clientId = String(url.searchParams.get("clientId") ?? "");

  if (!ID_RE.test(clientId)) {
    return json({ ok: false, error: "invalid_chat" }, 400);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "bad_json" }, 400);
  }
  const sub = body?.subscription;
  if (!sub || typeof sub?.endpoint !== "string" || typeof sub?.keys?.p256dh !== "string" || typeof sub?.keys?.auth !== "string") {
    return json({ ok: false, error: "invalid_subscription" }, 400);
  }
  if (!/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 512) {
    return json({ ok: false, error: "invalid_endpoint" }, 400);
  }

  // Forme alignée sur ce que le DO lit (endpoint + keys à la racine).
  const record = {
    endpoint: sub.endpoint,
    expirationTime: typeof sub.expirationTime === "number" ? sub.expirationTime : null,
    keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    email:
      typeof url.searchParams.get("email") === "string"
        ? url.searchParams.get("email")
        : null,
    updatedAt: new Date().toISOString(),
  };

  // Écriture via le DO (quota KV worker indépendant du binding Pages).
  const key = "push:" + clientId;
  try {
    const stub = env.CHAT_ROOM.idFromName("chat:store");
    const res = await env.CHAT_ROOM.get(stub).fetch(
      "https://internal/store-order",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ key, value: JSON.stringify(record) }),
      },
    );
    const data: any = await res.json().catch(() => null);
    if (!data || data.ok !== true) {
      return json({ ok: false, error: "kv_write_failed" }, 500);
    }
  } catch (e) {
    return json({ ok: false, error: "kv_write_failed" }, 500);
  }
  return json({ ok: true });
}
