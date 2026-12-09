import { useCallback, useEffect, useState } from "react";
import type { ListItem } from "./types";
import { normalizePackSize } from "./pricing";

const KEYS = {
  age: "ageVerified",
  list: "vape:my-list",
  lastOrder: "vape:last-order",
} as const;

// Dernière commande passée (panier conservé volontairement — décision 21/11).
// Servi à prévenir une commande EN DOUBLE si le client re-valide son panier.
export interface LastOrder {
  id: string;
  at: number; // epoch ms
}

export function saveLastOrder(id: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEYS.lastOrder, JSON.stringify({ id, at: Date.now() }));
  } catch {
    /* ignoré */
  }
}

/** Commande passée récemment (≤ 15 min) ? null sinon. */
export function getRecentOrder(): LastOrder | null {
  if (typeof window === "undefined") return null;
  try {
    const o = JSON.parse(window.localStorage.getItem(KEYS.lastOrder) ?? "null") as LastOrder | null;
    if (!o) return null;
    if (Date.now() - o.at > 15 * 60 * 1000) return null;
    return o;
  } catch {
    return null;
  }
}

// Durée de vie de la vérification d'âge : 30 jours (cahier des charges age gate).
const AGE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent("vape:storage", { detail: { key } }));
  } catch {
    // localStorage indisponible (privé, bloqué…) : on ne fait pas planter le site ;
    // sans persistance le modal sera simplement affiché à chaque visite (règle du cahier).
  }
}

// Lecture de la vérification d'âge, compatible avec l'ANCIEN format (avant 09/12,
// valeur brute `true`, sans expiration) : ces visiteurs restent vérifiés.
function getAgeVerified(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(KEYS.age);
    if (raw == null) return false;
    const data = JSON.parse(raw);
    if (data === true) return true; // ancien format : vérifié, pas d'expiration
    if (data && typeof data === "object") {
      const expiresAt = (data as { expiresAt?: number }).expiresAt;
      if (typeof expiresAt === "number") return expiresAt > Date.now();
    }
    return false;
  } catch {
    return false;
  }
}

export function useAgeVerified() {
  const [verified, setVerified] = useState<boolean>(() => getAgeVerified());
  const verify = useCallback(() => {
    try {
      write(KEYS.age, { expiresAt: Date.now() + AGE_TTL_MS });
    } catch {
      // persistance impossible : on valide quand même pour la session en cours
    }
    setVerified(true);
  }, []);
  return { verified, verify };
}

export function useMyList() {
  const [items, setItems] = useState<ListItem[]>(() => read<ListItem[]>(KEYS.list, []));

  useEffect(() => {
    const sync = () => setItems(read<ListItem[]>(KEYS.list, []));
    sync();
    const handler = (e: Event) => {
      if ((e as CustomEvent).detail?.key === KEYS.list) sync();
    };
    window.addEventListener("vape:storage", handler);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("vape:storage", handler);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const save = useCallback((next: ListItem[]) => {
    write(KEYS.list, next);
    setItems(next);
  }, []);

  const add = useCallback(
    (productId: string, quantity = 1) => {
      const current = read<ListItem[]>(KEYS.list, []);
      // Ne fusionne que dans une ligne HOMOGÈNE (sans flavors) — pas dans un
      // pack mélangé qui porte le même productId mais une composition propre.
      const idx = current.findIndex((i) => i.productId === productId && !i.flavors);
      const next =
        idx >= 0
          ? current.map((i, n) => (n === idx ? { ...i, quantity: normalizePackSize(i.quantity + quantity) } : i))
          : [...current, { productId, quantity: normalizePackSize(quantity) }];
      save(next);
    },
    [save],
  );

  const addPack = useCallback(
    (productId: string, quantity: number, flavors: string[]) => {
      const current = read<ListItem[]>(KEYS.list, []);
      // Même pack (même saveur principale + mêmes saveurs, même ordre) → fusion.
      const key = JSON.stringify(flavors);
      const idx = current.findIndex(
        (i) => i.productId === productId && i.flavors && JSON.stringify(i.flavors) === key,
      );
      const next =
        idx >= 0
          ? current.map((i, n) => (n === idx ? { ...i, quantity: normalizePackSize(i.quantity + quantity) } : i))
          : [...current, { productId, quantity: normalizePackSize(quantity), flavors }];
      save(next);
    },
    [save],
  );

  const setQuantity = useCallback(
    (productId: string, quantity: number, flavors?: string[]) => {
      const current = read<ListItem[]>(KEYS.list, []);
      const normalizedQuantity = normalizePackSize(quantity);
      const match = (i: ListItem) =>
        i.productId === productId &&
        (flavors === undefined) === (i.flavors === undefined) &&
        (flavors === undefined || JSON.stringify(i.flavors) === JSON.stringify(flavors));
      const next =
        quantity <= 0
          ? current.filter((i) => !match(i))
          : current.some(match)
            ? current.map((i) => (match(i) ? { ...i, quantity: normalizedQuantity } : i))
            : [...current, { productId, quantity: normalizedQuantity, flavors }];
      save(next);
    },
    [save],
  );

  const remove = useCallback(
    (productId: string, flavors?: string[]) => {
      const match = (i: ListItem) =>
        i.productId === productId &&
        (flavors === undefined) === (i.flavors === undefined) &&
        (flavors === undefined || JSON.stringify(i.flavors) === JSON.stringify(flavors));
      save(read<ListItem[]>(KEYS.list, []).filter((i) => !match(i)));
    },
    [save],
  );

  const clear = useCallback(() => save([]), [save]);

  return { items, add, addPack, setQuantity, remove, clear };
}
