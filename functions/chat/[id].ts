// Étape 2 — Point d'entrée WebSocket du chat maison.
// Le client appelle `wss://<site>/chat/<clientId>?username=…&email=…&order=…&amount=…`.
// Cette fonction NE FAIT QU'UN PROXY : elle forwarde la requête d'upgrade au
// Durable Object ChatRoom (`chat:<clientId>`), qui accepte lui-même la WebSocket
// (hibernation) et rejoue l'historique. Aucune logique métier ici.
//
// ⚠️ Ne PAS ouvrir de WebSocket côté Pages (les Pages Functions, comme les
// Workers, ne servent que de relais d'upgrade — la paire est créée par le DO).
import type { ChatRoomEnv } from "../_lib/chat-env";

// ID opaque du client : même plage que getClientId() de src/lib/chat.ts
// (A-Za-z0-9_-, 6..128) + borne stricte côté serveur pour idFromName.
const ID_RE = /^[A-Za-z0-9_-]{6,128}$/;

export async function onRequestGet({ request, env, params }: any): Promise<Response> {
  const id = String(params.id ?? "");
  if (!ID_RE.test(id)) {
    return new Response(JSON.stringify({ error: "invalid_client_id" }), {
      status: 400,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }

  // La requête doit être une vraie demande d'upgrade WebSocket.
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response(JSON.stringify({ error: "ws_upgrade_required" }), {
      status: 400,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }

  const chatRoom = (env as ChatRoomEnv).CHAT_ROOM;
  const roomId = chatRoom.idFromName("chat:" + id);
  const stub = chatRoom.get(roomId);
  // Forward intégral (URL + headers Upgrade/Sec-WebSocket) → le DO rend le 101.
  return stub.fetch(request);
}