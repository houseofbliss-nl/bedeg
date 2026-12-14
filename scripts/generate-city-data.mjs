/**
 * generate-city-data.mjs — Vapor Lane (puffstorea420.shop)
 *
 * Génère `public/data/city-pages.json` : pour les villes DÉDIÉES (Option B,
 * mini-set des capitales/CBD à vraie demande), les données réelles du hub
 * warehouse (adresse, coordonnées, état) + villes voisines (maillage local) +
 * intro/FAQ éditoriales Vapor Lane.
 *
 * Source unique de la PARITÉ SPA/statique : la route SPA /vape-shop/<ville>/ lit
 * ce fichier au runtime, le prerender le lit pour injecter le seo-block statique.
 *
 * RÈGLE SITE : JAMAIS d'adresse/infos fabriquées — seules les données réelles des
 * 108 hubs warehouses.json sont exposées. Pas d'horaires inventés, pas de téléphone.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PUBLIC_DATA = join(ROOT, "public", "data");
const OUT = join(PUBLIC_DATA, "city-pages.json");

const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const warehouses = readJson(join(ROOT, "functions", "_lib", "warehouses.json"));
const hubs = Array.isArray(warehouses) ? warehouses : Object.values(warehouses).flat();
const active = hubs.filter((h) => h.active === true);

// Les 9 villes DÉDIÉES (capitales/CBD à vraie demande). Les 8 régionales restantes
// (Townsville, Rockhampton, Mount Isa, Alice Springs, Port Hedland, Broome,
// Kalgoorlie, Cairns) = présentes partout sans page dédiée (page seulement si GSC).
const CITIES = [
  { city: "Sydney", state: "NSW" },
  { city: "Melbourne", state: "VIC" },
  { city: "Brisbane", state: "QLD" },
  { city: "Perth", state: "WA" },
  { city: "Adelaide", state: "SA" },
  { city: "Canberra", state: "ACT" },
  { city: "Gold Coast", state: "QLD" },
  { city: "Hobart", state: "TAS" },
  { city: "Darwin", state: "NT" },
];

// Villes voisines PARMI les pages dédiées (maillage local, aucun lien mort).
// Basé sur la géographie réelle AU (proximité / même état).
const NEARBY = {
  Sydney: ["Canberra"],
  Melbourne: ["Adelaide", "Hobart"],
  Brisbane: ["Gold Coast"],
  "Gold Coast": ["Brisbane"],
  Perth: ["Adelaide"],
  Adelaide: ["Melbourne", "Perth"],
  Canberra: ["Sydney"],
  Hobart: ["Melbourne"],
  Darwin: [],
};

// Intro éditoriale Vapor Lane par ville (contenu personnalisé, jamais copié).
// Vérité du service : coursier partout en AU, min A$100, livraison rapide.
const INTRO = {
  Sydney:
    "Vapor Lane delivers vapes, e-liquids and accessories across Sydney, NSW with fast courier delivery. Order the brands Australian vapers trust — IGET, Alibarbar, Geek Bar and more — with a minimum order of A$100.",
  Melbourne:
    "Vapor Lane delivers vapes, e-liquids and accessories across Melbourne, VIC with fast courier delivery. From disposables to pods and e-liquids, with a minimum order of A$100.",
  Brisbane:
    "Vapor Lane delivers vapes, e-liquids and accessories across Brisbane, QLD with fast courier delivery. Stock the brands Australian vapers trust, with a minimum order of A$100.",
  Perth:
    "Vapor Lane delivers vapes, e-liquids and accessories across Perth, WA with fast courier delivery. Disposables, pods, e-liquids and more, with a minimum order of A$100.",
  Adelaide:
    "Vapor Lane delivers vapes, e-liquids and accessories across Adelaide, SA with fast courier delivery. Stock the brands Australian vapers trust, with a minimum order of A$100.",
  Canberra:
    "Vapor Lane delivers vapes, e-liquids and accessories across Canberra, ACT with fast courier delivery. From disposables to pods and e-liquids, with a minimum order of A$100.",
  "Gold Coast":
    "Vapor Lane delivers vapes, e-liquids and accessories across the Gold Coast, QLD with fast courier delivery. Stock the brands Australian vapers trust, with a minimum order of A$100.",
  Hobart:
    "Vapor Lane delivers vapes, e-liquids and accessories across Hobart, TAS with fast courier delivery. Disposables, pods, e-liquids and more, with a minimum order of A$100.",
  Darwin:
    "Vapor Lane delivers vapes, e-liquids and accessories across Darwin, NT with fast courier delivery. Stock the brands Australian vapers trust, with a minimum order of A$100.",
};

const FAQ = {
  Sydney: [
    { q: "Does Vapor Lane deliver vapes in Sydney?", a: "Yes — fast courier delivery across Sydney and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Sydney?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  Melbourne: [
    { q: "Does Vapor Lane deliver vapes in Melbourne?", a: "Yes — fast courier delivery across Melbourne and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Melbourne?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  Brisbane: [
    { q: "Does Vapor Lane deliver vapes in Brisbane?", a: "Yes — fast courier delivery across Brisbane and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Brisbane?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  Perth: [
    { q: "Does Vapor Lane deliver vapes in Perth?", a: "Yes — fast courier delivery across Perth and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Perth?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  Adelaide: [
    { q: "Does Vapor Lane deliver vapes in Adelaide?", a: "Yes — fast courier delivery across Adelaide and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Adelaide?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  Canberra: [
    { q: "Does Vapor Lane deliver vapes in Canberra?", a: "Yes — fast courier delivery across Canberra and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Canberra?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  "Gold Coast": [
    { q: "Does Vapor Lane deliver vapes on the Gold Coast?", a: "Yes — fast courier delivery across the Gold Coast and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock on the Gold Coast?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  Hobart: [
    { q: "Does Vapor Lane deliver vapes in Hobart?", a: "Yes — fast courier delivery across Hobart and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Hobart?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
  Darwin: [
    { q: "Does Vapor Lane deliver vapes in Darwin?", a: "Yes — fast courier delivery across Darwin and all of Australia, with a minimum order of A$100." },
    { q: "Which brands does Vapor Lane stock in Darwin?", a: "IGET, Alibarbar, Geek Bar, Elf Bar, Lost Mary and more — plus pods, mods and e-liquids." },
  ],
};

function slugFor(city) {
  // slug = ville seule (la route /vape-shop/$slug porte déjà le préfixe vape-shop)
  return city.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const cities = CITIES.map((c) => {
  const hubsIn = active.filter((h) => h.city === c.city);
  // hub représentatif = CBD si dispo, sinon premier actif
  const cbd = hubsIn.find((h) => /cbd|central/i.test(h.id)) || hubsIn[0];
  const nearby = (NEARBY[c.city] || []).map((cityName) => {
    const t = CITIES.find((x) => x.city === cityName);
    return t ? { city: t.city, state: t.state, slug: slugFor(t.city) } : null;
  }).filter(Boolean);

  return {
    slug: slugFor(c.city),
    city: c.city,
    state: c.state,
    address: cbd?.address || null,
    lat: cbd?.lat ?? null,
    lng: cbd?.lng ?? null,
    hubCount: hubsIn.length,
    hubs: hubsIn.map((h) => ({ id: h.id, address: h.address })),
    nearby,
    intro: INTRO[c.city],
    faq: FAQ[c.city] || [],
  };
});

mkdirSync(dirname(OUT), { recursive: true });
const text = JSON.stringify({ cities }, null, 2).replace(/\n/g, "\r\n") + "\r\n";
writeFileSync(OUT, text, "utf8");
console.log(`city-pages.json : ${cities.length} villes dédiées (CRLF)`);
for (const c of cities) {
  console.log(`  /${c.slug}/ ${c.city}, ${c.state} — hub « ${c.address} » (${c.hubCount} hubs), voisines: ${c.nearby.map((n) => n.city).join(", ") || "—"}`);
}