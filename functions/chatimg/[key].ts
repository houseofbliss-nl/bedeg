// Étape 5 — Serveur d'images de chat (/chatimg/<key>).
// Les photos (client OU admin) sont stockées dans le KV CHAT_IMAGES (clé `i_…`,
// TTL 7 j) ; les messages du ChatRoom référencent `/chatimg/<key>` et ce endpoint
// les renvoie au navigateur. Lecture KV = lire, peu coûteuse, quota intact.
const KEY_RE = /^i_[a-z0-9]{32}$/;

function contentType(bytes: Uint8Array | ArrayBuffer | null): string {
  if (bytes instanceof Uint8Array && bytes.length >= 8) {
    // PNG  \x89PNG\r\n\x1a\n ; WebP  RIFF....WEBP ; sinon JPEG.
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return "image/png";
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57) return "image/webp";
  }
  return "image/jpeg";
}

export async function onRequestGet({ request, env }: any): Promise<Response> {
  const url = new URL(request.url);
  const key = (url.pathname.split("/").pop() ?? "").trim();
  if (!KEY_RE.test(key)) return new Response("not found", { status: 404 });

  const kv = env.CHAT_IMAGES as { get(k: string, t: "arrayBuffer"): Promise<Uint8Array | null> } | undefined;
  if (!kv) return new Response("images unavailable", { status: 500 });
  try {
    const bytes = await kv.get(key, "arrayBuffer");
    if (!bytes) return new Response("not found", { status: 404 });
    return new Response(bytes, {
      status: 200,
      headers: {
        "content-type": contentType(bytes),
        "cache-control": "public, max-age=300",
      },
    });
  } catch (e) {
    console.error("[chatimg] get KO " + String(e?.message ?? e));
    return new Response("error", { status: 500 });
  }
}