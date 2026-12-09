// Étape 3 — Relais Telegram bidirectionnel : sens ADMIN → CLIENT.
// Le bot @vapor_lane_orders_bot reçoit les updates par webhook (setWebhook pointe ici).
//
// Flux retenu (recette VapeSpot, validée) :
//   1. L'admin appuie sur « ↩️ Reply » (callback_data = clientId, ≤ 64 octets)
//      → on MÉMORISE la cible dans le KV `chat-pending:<Telegram chat id>`
//        (TTL 15 min) + on signale « Support is typing… » au client (frame 2 sens).
//   2. L'admin tape son message → `message.text` → on lit la cible → POST vers le
//      bon ChatRoom (`chat:<clientId>`) → le DO pousse dans la WebSocket client.
//   3. Cible consommée (effacée). L'admin ne tape JAMAIS de numéro : bouton puis
//      réponse. Pas de mapping msgId→conversation (simplicité).
//
// Sécurité : header `X-Telegram-Bot-Api-Secret-Token` contre TELEGRAM_WEBHOOK_SECRET
// (posé côté Pages) — le webhook est REJETÉ si le header ne matche pas.

const PENDING_PREFIX = "chat-pending:";
const ID_RE = /^[A-Za-z0-9_-]{6,128}$/;
const TTL_MS = 15 * 60 * 1000;

// Client ID valide (clé du ChatRoom) ? callback_data vient du DO/nos boutons.
function validId(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return ID_RE.test(s) ? s : null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

// POST {text, typing} vers le ChatRoom `chat:<clientId>` (même préfixe partout —
// un autre préfixe = instance DO vide, bug classique). Renvoie ok.
async function pushToChat(env: any, clientId: string, payload: Record<string, unknown>): Promise<{ ok: boolean; status: number }> {
  try {
    const room = env.CHAT_ROOM;
    const id = room.idFromName("chat:" + clientId);
    const stub = room.get(id);
    const res = await stub.fetch("https://internal/push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    return { ok: res.status === 200, status: res.status };
  } catch (e: any) {
    console.error("[webhook] pushToChat KO " + String(e?.message || e));
    return { ok: false, status: 0 };
  }
}

// Étape 5 — stocke des octets image dans KV via la route /store-image du DO
// (binding CHAT_IMAGES du WORKER, qui a du budget KV ; le binding Pages est à
// son quota — fix 04/12). Renvoie `{ok,key}` où key sert de /chatimg/<key>.
async function storeImageViaDo(env: any, bytes: Uint8Array | ArrayBuffer): Promise<{ ok: boolean; key: string }> {
  try {
    const room = env.CHAT_ROOM;
    const id = room.idFromName("chat:store"); // tenant sticky (comme le checkout)
    const stub = room.get(id);
    const res = await stub.fetch("https://internal/store-image", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: bytes,
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; key?: string } | null;
    return { ok: res.status === 200 && !!data?.ok, key: data?.key ?? "" };
  } catch (e: any) {
    console.error("[webhook] storeImageViaDo KO " + String(e?.message || e));
    return { ok: false, key: "" };
  }
}

// Télécharge le fichier le plus grand de l'update photo Telegram (getFile →
// octets) et renvoie les bytes pour stockage.
async function downloadTelegramPhoto(env: any, photo: Array<{ file_id: string }>): Promise<Uint8Array | null> {
  if (!photo?.length) return null;
  const fileId = photo[photo.length - 1].file_id;
  const token = env.TELEGRAM_BOT_TOKEN as string | undefined;
  if (!token) return null;
  const meta = await fetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`).catch(() => null);
  if (!meta || meta.status !== 200) return null;
  const j = (await meta.json().catch(() => null)) as { result?: { file_path?: string } } | null;
  if (!j?.result?.file_path) return null;
  const bin = await fetch(`https://api.telegram.org/file/bot${token}/${j.result.file_path}`).catch(() => null);
  if (!bin || bin.status !== 200) return null;
  return (await bin.arrayBuffer()) as Uint8Array;
}

export async function onRequestPost({ request, env }: any): Promise<Response> {
  // ── Sécurité : secret token du webhook ────────────────────────────────
  // trim : la valeur posée via `wrangler pages secret put` peut garder une
  // fin de ligne parasite — on compare sur la version lavée.
  const secret = String(env.TELEGRAM_WEBHOOK_SECRET ?? "").trim();
  if (secret) {
    const header = (request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "").trim();
    if (!header || header !== secret) {
      return new Response("forbidden", { status: 403 });
    }
  }

  let update: any;
  try {
    update = await request.json();
  } catch {
    return json({ ok: false, error: "bad_json" }, 400);
  }
  if (!update) return json({ ok: false, error: "bad_update" }, 400);

  // ── Cas 1 : l'admin a appuyé sur « ↩️ Reply » (callback_query) ────────
  const cb = update.callback_query;
  if (cb) {
    const clientId = validId(cb.data);
    const chatId = String(cb.message?.chat?.id ?? cb.from?.id ?? "");
    if (clientId && chatId) {
      // Mémorise la cible de la réponse (le prochain message de CET admin ira
      // vers ce client). TTL 15 min : au-delà, le message admin est ignoré.
      try {
        await env.VAPORLANE_ORDERS.put(PENDING_PREFIX + chatId, clientId, {
          expirationTtl: 15 * 60,
        });
      } catch (e: any) {
        console.error("[webhook] put pending KO " + String(e?.message || e));
      }
      // « Support is typing… » chez le client tant que l'admin n'a pas répondu
      // (frame volatil, effacée à la livraison réelle).
      await pushToChat(env, clientId, { typing: true }).catch(() => {});
    }
    // Confirme au bouton que l'update est traitée (Telegram enlève le spinner).
    try {
      await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ callback_query_id: cb.id }),
      });
    } catch {
      /* non bloquant */
    }
    return json({ ok: true, handled: "callback_query" });
  }

  // ── Cas 2 : message Telegram (texte OU photo) — ÉTAPE 5 ajoute photo ──
  const msg = update.message || update.edited_message;
  if (msg && typeof msg.chat?.id !== "undefined") {
    const chatId = String(msg.chat.id);
    // La cible n'est posée QUE par un clic sur ↩️ Reply : si absente/expirée,
    // le message admin est ignoré (rien à rattacher — l'admin répond toujours
    // depuis le bouton, jamais en tapant un numéro).
    const clientIdRaw = chatId
      ? await env.VAPORLANE_ORDERS.get(PENDING_PREFIX + chatId).catch(() => null)
      : null;
    const clientId = validId(clientIdRaw);
    if (!clientId) {
      return json({ ok: true, ignored: "no_pending_target" });
    }
    try {
      await env.VAPORLANE_ORDERS.delete(PENDING_PREFIX + chatId).catch(() => {});
    } catch {
      /* non bloquant */
    }

    // ÉTAPE 5 — photo : téléchargé → stocké (via le DO) → poussé au client.
    const photos = Array.isArray(msg.photo) ? (msg.photo as Array<{ file_id: string }>) : [];
    const caption = typeof msg.caption === "string" ? msg.caption : "";
    if (photos.length > 0) {
      const bytes = await downloadTelegramPhoto(env, photos);
      if (!bytes || !bytes.byteLength) {
        return json({ ok: false, error: "photo_download_failed" }, 502);
      }
      const st = await storeImageViaDo(env, bytes);
      if (!st.ok || !st.key) {
        return json({ ok: false, error: "photo_store_failed" }, 502);
      }
      // Le DO crée un message image `from:"admin"` (persisté + diffusé) ; la
      // légende (caption) devient le texte du message, façon WhatsApp.
      await pushToChat(env, clientId, { image: "/chatimg/" + st.key, text: caption || "" });
      return json({ ok: true, handled: "photo", to: clientId.slice(0, 10) });
    }

    // Texte : pousse le texte : le DO crée un message `from:"admin"` persisté +
    // diffusé, et coupe le « typing… ».
    if (typeof msg.text === "string") {
      await pushToChat(env, clientId, { text: msg.text });
      return json({ ok: true, handled: "message", to: clientId.slice(0, 10) });
    }
  }

  // Autres types d'update (autre bot, photo = Étape 5, etc.) : ignorés proprement.
  return json({ ok: true, ignored: true });
}