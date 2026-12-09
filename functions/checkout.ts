// Étape 1 — POST /checkout : création de commande côté serveur.
// Flux adapté du système VapeSpot (décisions validées 09/12) :
//   1. Email OBLIGATOIRE (nécessaire au suivi + à l'admin). L'ADRESSE de
//      livraison n'est PLUS jamais un blocage : peu importe ce que le client
//      tape (ou laisse vide), la commande AVANCE (règle conservée).
//      Sans adresse exploitable → entrepôt de repli + pas de géolocalisation
//      (l'admin clarifie par Telegram, le suivi montre les hubs sans tracé).
//   2. Géocodage BEST-EFFORT (Nominatim, cache KV) : si l'adresse n'est pas
//      trouvée ou le service KO → repli, JAMAIS un rejet de commande.
//   3. Entrepôt actif le plus proche (ou repli si pas de géocodage).
//   4. Numéro VL-XXXX via Durable Object (atomique).
//   5. Stockage KV PERMANENT (aucun TTL : une commande ne disparaît JAMAIS,
//      l'admin doit pouvoir agir même le lendemain). La fenêtre de paiement
//      30 min n'est posée que par l'admin à l'envoi des instructions ②.
//   6. AUCUN email au client au checkout — il ne reçoit RIEN tant que
//      l'admin n'a pas saisi les moyens de paiement et validé l'envoi ②
//      depuis la page admin. Seul le bot Telegram PRIVÉ du shop est notifié.
//   7. Réponse : { orderNumber } → le client s'en sert pour le chat.
// Anti-spam minimal : limite par IP (KV), sans casser l'usage normal.
import { geocodeAddress, nearestActiveWarehouse, fetchRoute, ACTIVE_WAREHOUSES } from "./_lib/geo";
import { orderNumber } from "./_lib/counter";
import { newPendingOrder, putOrder } from "./_lib/orders";
import { sendTelegram, replyButtonMarkup } from "./_lib/telegram";
import { fmtAud } from "./_lib/html";
import type { Order } from "./_lib/types";
import { MIN_ORDER_AUD } from "./_lib/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface CheckoutBody {
  email?: unknown;
  customerName?: unknown;
  deliveryAddress?: unknown;
  deliveryMethod?: unknown;
  items?: unknown;
  clientId?: unknown;      // clé du chat (getClientId) — bouton Reply + rattachement
  visitorLabel?: unknown;  // « Visitor 3568 » — même personne qu'au début du chat
  clientToken?: unknown;   // idempotence anti-doublon : token unique par tentative
}

function fail(msg: string, status = 400) {
  return new Response(JSON.stringify({ error: msg }), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

// ⚠️ Quota KV free = PAR BINDING : le binding Pages Function (VAPORLANE_ORDERS)
// est vite épuisé (~1000 écritures/j) → les commandes échouaient avec
// « couldn't place your order ». FIX : écrire via la route /store-order du
// Worker dédié (binding CHAT_INDEX du DO), qui partage le MÊME namespace KV
// mais un budget indépendant. (cf. [[cf-kv-free-write-cap]])
async function kvPutWorker(env: any, key: string, value: string, expirationTtl?: number): Promise<void> {
  const stub = env.CHAT_ROOM.idFromName("chat:store");
  const res = await env.CHAT_ROOM.get(stub).fetch(
    "https://internal/store-order",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, value, ...(expirationTtl ? { expirationTtl } : {}) }),
    }
  );
  try {
    const data = await res.json();
    if (!data || (data as any).ok !== true) {
      throw new Error("store-order nok: " + JSON.stringify(data));
    }
  } catch (e: any) {
    throw new Error("store-order failed: " + String(e?.message || e));
  }
}

export async function onRequestPost({ request, env }: any): Promise<Response> {
  // ── 1. Validation stricte des champs obligatoires ────────────────
  let body: CheckoutBody;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return fail("invalid_json");
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const customerName = String(body.customerName ?? "").trim().slice(0, 120);
  const deliveryAddress = String(body.deliveryAddress ?? "").trim().slice(0, 300);
  const deliveryMethod = String(body.deliveryMethod ?? "");
  const items = Array.isArray(body.items) ? body.items : [];
  // Identité du chat : clé opaque du navigateur (bouton Reply) + label Visitor.
  // OPTIONNELS mais fortement recommandés → rattachement de la commande au chat.
  const clientId = String(body.clientId ?? "").trim().slice(0, 64);
  const visitorLabel = String(body.visitorLabel ?? "").trim().slice(0, 64);
  const clientToken = String(body.clientToken ?? "").trim().slice(0, 64);

  if (!EMAIL_RE.test(email)) return fail("email_required");

  // L'adresse n'est JAMAIS un blocage : on la prend telle quelle, même courte
  // ou vide. Le géocodage ci-dessous est best-effort : si elle ne résout pas,
  // la commande avance avec un entrepôt de repli.

  // Items : structure minimale (productId, quantity) — les infos catalogue
  // restent côté client ; le montant est recalculé serveur depuis les items.
  const cleanItems: Order["items"] = [];
  let totalAud = 0;
  for (const it of items) {
    const productId = String(it?.productId ?? "").trim();
    const name = String(it?.name ?? "").trim().slice(0, 160);
    const quantity = Number(it?.quantity ?? 0);
    const priceAud = Number(it?.priceAud ?? 0);
    if (!productId) return fail("item_missing_product_id");
    if (!(quantity >= 1 && quantity <= 99 && Number.isInteger(quantity))) return fail("bad_quantity");
    if (!(priceAud > 0)) return fail("bad_price");
    cleanItems.push({ productId, quantity, name, priceAud });
    totalAud += priceAud * quantity;
  }
  if (cleanItems.length === 0) return fail("cart_empty");
  totalAud = Math.round(totalAud * 100) / 100;
  if (totalAud < MIN_ORDER_AUD) return fail(`min_order_${MIN_ORDER_AUD}`);
  // Le client paie TOUJOURS un total SANS centimes : arrondi en excès. Les prix
  // du catalogue restent inchangés (A$49.99…), seul le MONTANT DEMANDÉ devient
  // un entier (A$195 au lieu de A$194.96). Le MIN reste vérifié sur le montant
  // exact AVANT l'arrondi (une commande à 149.60 n'a pas droit à l'arrondi 150
  // même si ceil la ferait passer à 150).
  totalAud = Math.ceil(totalAud);

  // ── 2. IDEMPOTENCE anti-doublon ─────────────────────────────────
  // Si le client (ou un retour réseau / double-clic / refresh après confirmation)
  // renvoie la MÊME tentative de checkout (même clientToken), on renvoie la
  // commande DÉJÀ créée au lieu d'en fabriquer une nouvelle → fini le
  // double/triple/quadruple VL-XXXX reçu par l'admin. Vérifiée AVANT le
  // rate-limit pour ne pas consommer le budget IP sur un simple retry.
  // Cohérence STRONTE garantie par le Durable Object (check-then-set dans le
  // storage du DO) — le KV seul est éventuellement cohérent et laisserait un
  // trou pour un retry immédiat (voir OrderCounter.claimToken/bindToken).
  const counterId = env.ORDER_COUNTER.idFromName("orders");
  const counter: { next(): Promise<number>; claimToken(t: string): Promise<string | null>; bindToken(t: string, id: string): Promise<void> } = env.ORDER_COUNTER.get(counterId) as any;
  if (clientToken) {
    // 1) check dans le DO → cohérence immédiate
    const mapped = await counter.claimToken(clientToken).catch(() => null);
    if (mapped) {
      try {
        // ⚠️ la commande vit sous la clé `order:<id>` (jamais `<id>` nu)
        const existing = JSON.parse(((await env.VAPORLANE_ORDERS.get("order:" + mapped)) ?? "null") as string) as any;
        if (existing && existing.status) {
          return new Response(
            JSON.stringify({
              orderNumber: mapped,
              totalAud: existing.totalAud,
              warehouseCity: existing.warehouseCity,
              message: "order_created",
              duplicate: true,
            }),
            { status: 200, headers: { "content-type": "application/json; charset=utf-8" } }
          );
        }
      } catch {
        /* mapping présent mais commande injoignable → on laisse repartir */
      }
    }
    // 2) repli KV (le DO n'est pas toujours joignable à cette étape) : idempotence
    //    pour les retries lents > propagation KV, sans détruire le cas rapide.
    else {
      const kvMapped = (await env.VAPORLANE_ORDERS.get("checkout-token:" + clientToken).catch(() => null)) as string | null;
      if (kvMapped) {
        try {
          const existing = JSON.parse(((await env.VAPORLANE_ORDERS.get("order:" + kvMapped)) ?? "null") as string) as any;
          if (existing && existing.status) {
            return new Response(
              JSON.stringify({
                orderNumber: kvMapped,
                totalAud: existing.totalAud,
                warehouseCity: existing.warehouseCity,
                message: "order_created",
                duplicate: true,
              }),
              { status: 200, headers: { "content-type": "application/json; charset=utf-8" } }
            );
          }
        } catch {
          /* idem */
        }
      }
    }
  }

  // ── 2b. Anti-spam : 10 commandes / 15 min / IP ───────────────────
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const rateKey = "checkout-ratelimit:" + ip;
  const hitRaw = await env.VAPORLANE_ORDERS.get(rateKey);
  const hit = Number(hitRaw ?? 0) + 1;
  if (hit > 10) return fail("too_many_orders", 429);
  // Écriture via le Worker (quota KV par binding distinct) — best-effort : si
  // le quota worker est lui aussi épuisé, on ne bloque PAS la commande.
  try {
    await kvPutWorker(env, rateKey, String(hit), 15 * 60);
  } catch {
    await env.VAPORLANE_ORDERS.put(rateKey, String(hit), { expirationTtl: 15 * 60 }).catch(() => {});
  }

  // ── 3. Géocodage BEST-EFFORT + entrepôt actif le plus proche ──────────
  // L'adresse ne bloque JAMAIS. Si le géocodage échoue (adresse introuvable,
  // Nominatim KO, ou champ vide) → entrepôt de repli (1er actif), lat/lng null,
  // route null : la commande AVANCE, l'admin clarifie via Telegram et /track
  // montre les hubs sans tracé ni adresse.
  let geo: { lat: number; lng: number } | null = null;
  try {
    geo = deliveryAddress.trim().length > 2
      ? await geocodeAddress(env, deliveryAddress)
      : null;
  } catch {
    geo = null; // jamais un rejet de commande pour une adresse
  }
  const nearest = geo ? nearestActiveWarehouse(geo.lat, geo.lng).warehouse : null;
  const warehouse = nearest ?? ACTIVE_WAREHOUSES[0];
  if (!warehouse) return fail("no_warehouse_available", 503);

  // ── 3b. Route routière RÉELLE entrepôt → adresse (OSRM, cache KV) ──
  // Stockée sur la commande → /track affiche le VRAI tracé (rues) + temps de
  // conduite réaliste. Jamais de calcul sur /track (anti-enum + latence).
  // Si OSRM est indisponible OU PAS d'adresse géocodée → route null : /track
  // affiche les marqueurs sans ligne.
  let route = null;
  if (geo) {
    try {
      route = await fetchRoute(env, warehouse.lat, warehouse.lng, geo.lat, geo.lng);
    } catch {
      route = null; // OSRM down/timeout : on n'empêche JAMAIS la commande
    }
    if (route && route.km > 400) route = null; // hors zone coursier → Australia Post
  }

  // ── 4. Numéro atomique VL-XXXX ───────────────────────────────────
  // La classe OrderCounter vit dans le Worker dédié vaporlane-orders-do
  // (do-worker/) ; ici on appelle simplement son `next()` via le binding.
  const n = await counter.next();
  const id = orderNumber(n);

  // ── 5. Stockage (PERMANENT, plus aucun TTL) ─────────────────────
  const order = newPendingOrder({
    id,
    email,
    clientId: clientId || null,
    visitorLabel: visitorLabel || null,
    customerName,
    deliveryAddress,
    deliveryMethod: deliveryMethod === "australia_post" ? "australia_post" : "courier",
    items: cleanItems,
    totalAud,
    warehouseId: warehouse.id,
    warehouseCity: warehouse.city,
    lat: geo ? geo.lat : null,
    lng: geo ? geo.lng : null,
    route,
  });
  try {
    await kvPutWorker(env, "order:" + order.id, JSON.stringify(order));
  } catch {
    await putOrder(env, order);
  }
  // Mémorise le token → ordre pour dédoublonner les retries de CETTE durée.
  // Source de vérité = Durable Object (cohérence forte, écart immédiat avec les
  // réécoutes). Le KV reste écrit par confort (audit 24 h), jamais nécessaire.
  if (clientToken) {
    try {
      await counter.bindToken(clientToken, order.id);
    } catch {
      /* DO injoignable : le KV ci-dessous prendra le relais (post-propagation) */
    }
    try {
      await kvPutWorker(env, "checkout-token:" + clientToken, order.id, 24 * 3600);
    } catch {
      await env.VAPORLANE_ORDERS.put("checkout-token:" + clientToken, order.id, { expirationTtl: 24 * 3600 }).catch(() => {});
    }
  }

  // ── 6. AUCUN email client ici — seule la notif Telegram interne part ──
  // Le client ne reçoit RIEN tant que l'admin n'a pas saisi les moyens de
  // paiement et validé les instructions (②) — celles-ci arrivent dans le chat
  // maison intégré. Seule la notification Telegram s'envoie (bot PRIVÉ du shop,
  // jamais le client) — toujours en ANGLAIS : marché australien.
  await sendTelegram(
    env,
    `🛒 New order ${order.id}\n${order.visitorLabel ? `👤 Visitor ${order.visitorLabel}\n` : ""}💰 ${fmtAud(order.totalAud)}\n📍 ${order.warehouseCity} → ${order.deliveryAddress}\n📧 ${order.email}`,
    undefined,
    replyButtonMarkup(clientId || null)
  );

  // ── Réponse : numéro + infos pour la confirmation client ─────────
  return new Response(
    JSON.stringify({
      orderNumber: order.id,
      totalAud: order.totalAud,
      warehouseCity: warehouse.city,
      message: "order_created",
    }),
    {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8" },
    }
  );
}