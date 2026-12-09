/*
 * Schéma de navigation façon auvaper (relevé à la source 09/12).
 *
 * Auvaper groupe son menu en « VAPE STORE » (types d'appareils : Disposable,
 * Repeatable, Vape Pod, DTL) + « BRAND SPACES » + « WHY CHOOSE US ».
 * Chez Vapor Lane : les rayons vape (matériel + e-liquids + accessoires)
 * passent dans le groupe « Vape Store », les rayons dérivés dans
 * « More Products », puis les marques et Why Choose Us.
 *
 * ⚠️ RÈGLE DE SÛRETÉ : TOUT lien est construit depuis les SLUGS réels
 * (search.json / meta.json). On ne reconstruit JAMAIS une URL depuis un
 * libellé affiché (le fil d'Ariane le faisait — corrigé).
 *
 * Les libellés peuvent diverger de meta.json : c'est voulu (renommage
 * « façon auvaper » : Disposable, Mod & Kit (DTL), Vape Pod…). meta.json
 * garde les slugs/classes inchangés → SEO intact.
 */

import type { NavNode } from "./data";

export type NavLeaf = {
  label: string;
  to: string;
  params?: Record<string, string>;
  search?: Record<string, string>;
};

export type NavBranch = {
  label: string;
  children: NavLeaf[];
};

export type NavItem = NavLeaf | NavBranch;

/** Groupe « Vape Store » — les rayons vape, façon auvaper (types d'appareils). */
export const VAPE_STORE_NAV: NavItem[] = [
  {
    label: "Disposable",
    to: "/products/e-cigarettes",
    search: { sub: "disposables" },
  },
  {
    label: "Mod & Kit (DTL)",
    to: "/products/e-cigarettes",
    search: { sub: "mods" },
  },
  {
    label: "Vape Pod",
    to: "/products/e-cigarettes",
    search: { sub: "pod-systems" },
  },
  { label: "Pods & Cartridges", to: "/products/pods-cartridges" },
  {
    label: "E-Liquid",
    to: "/products/e-liquids",
    children: [
      { label: "Nic Salt", to: "/products/e-liquids", search: { sub: "nic-salt" } },
      { label: "Freebase", to: "/products/e-liquids", search: { sub: "freebase" } },
      { label: "Shortfill", to: "/products/e-liquids", search: { sub: "shortfill" } },
    ],
  },
  {
    label: "Accessories",
    to: "/products/accessories",
    children: [
      { label: "Coils & Atomizers", to: "/products/accessories", search: { sub: "coils-&-atomizers" } },
      { label: "Tanks & Glass", to: "/products/accessories", search: { sub: "tanks-&-glass" } },
      { label: "Batteries & Chargers", to: "/products/accessories", search: { sub: "batteries-&-chargers" } },
      { label: "Tools & Diy", to: "/products/accessories", search: { sub: "tools-&-diy" } },
    ],
  },
  {
    label: "Vaporizers",
    to: "/products/vaporizers",
    children: [
      { label: "Dry Herb", to: "/products/vaporizers", search: { sub: "dry-herb" } },
      { label: "Concentrate Wax", to: "/products/vaporizers", search: { sub: "concentrate-wax" } },
    ],
  },
];

/** Groupe « More Products » — les rayons dérivés (accordéon pile, hors vape). */
export const MORE_NAV: NavItem[] = [
  {
    label: "Cannabinoids",
    to: "/products/cannabinoids",
    children: [
      { label: "Cannabinoids Vapes", to: "/products/cannabinoids", search: { sub: "cannabinoids-vapes" } },
      { label: "Cannabinoids E Liquids", to: "/products/cannabinoids", search: { sub: "cannabinoids-e-liquids" } },
    ],
  },
  {
    label: "Edibles",
    to: "/products/edibles",
    children: [
      { label: "Gummies", to: "/products/edibles", search: { sub: "gummies" } },
      { label: "Chocolate", to: "/products/edibles", search: { sub: "chocolate" } },
    ],
  },
  {
    label: "Nicotine",
    to: "/products/nicotine",
    children: [
      { label: "Pouches", to: "/products/nicotine", search: { sub: "pouches" } },
      { label: "Gum", to: "/products/nicotine", search: { sub: "gum" } },
    ],
  },
  {
    label: "Psychedelics",
    to: "/products/psychedelics",
    children: [
      { label: "Mushroom", to: "/products/psychedelics", search: { sub: "mushroom" } },
      { label: "Dmt", to: "/products/psychedelics", search: { sub: "dmt" } },
    ],
  },
  { label: "Tobacco", to: "/products/tabac" },
];

/** Marques mises en avant (BRAND SPACES) — top vente, façon auvaper. */
export const BRAND_SPACES = [
  "IGET",
  "Alibarbar",
  "Gunnpod",
  "GeekVape",
  "VooPoo",
  "Vaporesso",
  "SMOK",
  "Aspire",
  "Uwell",
  "HQD",
  "Al Fakher",
];

/**
 * Les deux groupes du tiroir mobile, dans l'ordre = les branches AUTRE du
 * schéma : le tiroir garde son accordéon complet (2 niveaux) mais présente
 * d'abord Vape Store puis More Products, avant BRAND SPACES + WHY CHOOSE US.
 */
export const NAV_GROUPS: { title: string; cats: string[] }[] = [
  {
    title: "Vape Store",
    cats: ["e-cigarettes", "pods-cartridges", "e-liquids", "accessories", "vaporizers"],
  },
  {
    title: "More Products",
    cats: ["cannabinoids", "edibles", "nicotine", "psychedelics", "tabac"],
  },
];

/** Retrouve un nœud (catégorie ou sous) de la forêt buildNavTree par slug. */
export function findNavBySlug(tree: NavNode[], slug: string): NavNode | null {
  for (const node of tree) {
    if (node.slug === slug) return node;
    if (node.children.length) {
      const sub = node.children.find((c) => c.slug === slug);
      if (sub) return sub;
      for (const c of node.children) {
        if (c.children.length) {
          const ss = c.children.find((x) => x.slug === slug);
          if (ss) return ss;
        }
      }
    }
  }
  return null;
}