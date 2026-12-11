// Helpers du chat maison (Étape 1+). Identifiant opaque + libellé convivial,
// stables en localStorage (même navigateur = même conversation, même commande).

const CLIENT_KEY = "vape:chat-client";
const VISITOR_KEY = "vape:chat-visitor";

function ls(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function read<T>(key: string, fb: T): T {
  try {
    const v = ls()?.getItem(key);
    return v ? (JSON.parse(v) as T) : fb;
  } catch {
    return fb;
  }
}

function write(key: string, value: unknown): void {
  try {
    ls()?.setItem(key, JSON.stringify(value));
  } catch {
    /* ignoré (mode privé/site data bloqué) */
  }
}

// ID opaque stable (clé du Durable Object chat:<id>). Borne + caractères sûrs
// (validé côté serveur par ID_RE). Court (~14 car.) pour tenir dans le
// callback_data du bouton ↩️ Reply de Telegram (limite 64 octets).
export function getClientId(): string {
  let id = read<string | null>(CLIENT_KEY, null);
  if (!id || !/^[A-Za-z0-9_-]{6,128}$/.test(id)) {
    id =
      "c" +
      Math.random().toString(36).slice(2, 12) +
      Date.now().toString(36).slice(-5);
    write(CLIENT_KEY, id);
  }
  return id;
}

// Libellé convivial affiché à l'admin avant commande : « Visitor 8327 » (4 chiffres).
export function getVisitorLabel(): string {
  let label = read<string | null>(VISITOR_KEY, null);
  if (!label) {
    label = String(1000 + Math.floor(Math.random() * 9000));
    write(VISITOR_KEY, label);
  }
  return label;
}

// ── Liaison checkout → chat (Étape 4) ─────────────────────────────────────
// Le widget se RECONNECTE avec ?order=&email=&amount= dès qu'une commande est
// passée : le DO épinglera la conversation sur VL-XXXX (+ bulle « Order placed »).
export interface OrderPlacedInfo {
  order: string;
  email: string;
  totalAud?: number;
}

// Appelé par MyList.tsx au succès du POST /checkout (événement DOM).
export function emitOrderPlaced(info: OrderPlacedInfo): void {
  write("vape:chat-last-total", info.totalAud ?? 0);
  try {
    window.dispatchEvent(new CustomEvent("vape:order-placed", { detail: info }));
  } catch {
    /* environnement sans DOM (test) */
  }
}

// Dernière commande NON encore « rattachée » au chat (≤ 15 min, clé une seule fois)
// + email/total persistés au checkout. Retourne null si rien à rattacher.
export function readOrderAttach(): OrderPlacedInfo | null {
  const recent = (() => {
    try {
      const o = JSON.parse(localStorage.getItem("vape:last-order") ?? "null") as
        | { id: string; at: number }
        | null;
      if (!o) return null;
      if (Date.now() - o.at > 15 * 60 * 1000) return null;
      return o;
    } catch {
      return null;
    }
  })();
  if (!recent) return null;
  const doneKey = "vape:chat-attached:" + recent.id;
  if (localStorage.getItem(doneKey)) return null;
  const email = localStorage.getItem("vape:contact-email") ?? "";
  const total = Number(localStorage.getItem("vape:chat-last-total") ?? "0");
  return { order: recent.id, email, totalAud: total > 0 ? total : undefined };
}

// Marque la commande comme rattachée (le widget n'attache qu'une fois).
export function markOrderAttached(orderId: string): void {
  try {
    localStorage.setItem("vape:chat-attached:" + orderId, "1");
  } catch {
    /* ignoré */
  }
}

// Événement global « ouvrir le chat » (28/11, port vapespot) : tout bouton
// « Chat » du site (Header/Hero/Sidebar/barre du bas) le dispatch ; le widget
// s'y abonne pour ouvrir le panneau directement, sans ancrer de commande.
export const CHAT_OPEN_EVENT = "vape:chat-open";

export function openChat(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(CHAT_OPEN_EVENT));
  } catch {
    /* ignoré */
  }
}