import { useCallback, useEffect, useState } from "react";
import type { ListItem } from "./types";
import { normalizePackSize } from "./pricing";

const KEYS = {
  age: "ageVerified",
  list: "vape:my-list",
} as const;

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
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("vape:storage", { detail: { key } }));
}

export function useAgeVerified() {
  const [verified, setVerified] = useState<boolean>(() =>
    read<boolean>(KEYS.age, false)
  );
  const verify = useCallback(() => {
    write(KEYS.age, true);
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
