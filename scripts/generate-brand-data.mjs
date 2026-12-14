/**
 * generate-brand-data.mjs — Vapor Lane (puffstorea420.shop)
 *
 * Génère `public/data/brand-products.json` : par marque réelle de brands.json,
 * la liste des séries (table appareils = produits path[0]==="e-cigarettes") avec
 * specs représentatives (puffs, prix, rechargeable, A$/1000 puffs) + grille produits.
 *
 * Source unique pour la PARITÉ SPA/statique : le composant React de la route
 * /brands/<slug>/ lit ce même fichier au runtime, le prerender le lit pour
 * injecter le seo-block statique. Écrit en CRLF byte-exacte (règle 8).
 *
 * La table ne porte QUE sur les produits appareils (e-cigarettes) — pas les
 * consommables (leçon ef4e4be : unités simples préférées au bulk). Quand une
 * série de mod/pod n'a pas de puff_count, puffs/per1000 = null (honnête).
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PUBLIC_DATA = join(ROOT, "public", "data");
const OUT = join(PUBLIC_DATA, "brand-products.json");

const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const meta = readJson(join(PUBLIC_DATA, "meta.json"));
const search = readJson(join(PUBLIC_DATA, "search.json"));
const brandsJson = readJson(join(PUBLIC_DATA, "brands.json"));

// Intro éditoriale Vapor Lane (contenu personnalisé, jamais copié de VapeSpot).
// Rédigée à partir du catalogue réel (séries, puff counts, types).
const INTRO = {
  iget:
    "IGET is Australia's most popular disposable vape brand. The Vapor Lane catalogue covers the IGET BAR Plus, Moon K5000, Legend, Hot L5500, Star L7000 and the big-puff Bar Pro — from 3,500 to 12,000 puffs. Known for consistent flavour, draw-activated firing and honest rechargeable models like the Moon K5000 and Star L7000.",
  alibarbar:
    "Alibarbar is a heavy-hitter in Australian disposables, led by the rechargeable Ingot 9000. Vapor Lane stocks the Ingot 9000, the long-lasting Upload 25K and the compact Pandora 7000 — big puff counts with bold, reliable flavour.",
  elfbar:
    "Elf Bar is a global disposables pioneer. At Vapor Lane the ElfX disposable and the ElfLiq nic salt line bring smooth, consistent nicotine delivery and a wide flavour range.",
  geekbar:
    "Geek Bar makes high-puff, rechargeable disposables that stay strong to the last puff. Vapor Lane carries the Pulse 9000, Pulse X 25K, Pulse X Platinum, Meloso MAX 9000 and Meloso 30K — long battery life with intense flavour.",
  lostmary:
    "Lost Mary builds compact, pocket-friendly disposables like the BM6000, MO5000 and MC25000. Sleek devices, satisfying nicotine delivery and a broad flavour range — a Vapor Lane customer favourite.",
  uwell:
    "Uwell is trusted for refined pod and tank systems. The Caliburn pod line and Crown and Valyrian tanks use precise coil technology for a cleaner, more flavourful vape.",
  vaporesso:
    "Vaporesso balances reliable power with impressive coil options. Vapor Lane stocks the Gen, Luxe and Armour mod lines plus the XROS pod range — from everyday pods to high-wattage devices.",
  voopoo:
    "VooPoo pairs bold design with consistent performance. The Drag, Argus and Vinci ranges — plus the rechargeable Argus Bar Pro Max disposable — cover pod, mod and disposable users alike.",
};

// FAQ éditoriale par marque (2-3 questions, specs réelles, ton Vapor Lane).
const FAQ = {
  iget: [
    { q: "Which IGET disposable has the most puffs at Vapor Lane?", a: "The IGET Bar Pro and ONE Chupa reach up to 10,000–12,000 puffs. The Moon K5000 and Star L7000 are rechargeable models around 5,000–7,000 puffs." },
    { q: "Are IGET disposables rechargeable?", a: "Some are. The Moon K5000, Star L7000, BAR Plus and Bar Pro are rechargeable; classic models like the Bar 3500, Legend and Hot L5500 are single-use." },
    { q: "Does Vapor Lane deliver IGET across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
  alibarbar: [
    { q: "Is the Alibarbar Ingot 9000 rechargeable?", a: "Yes. The Ingot 9000 is a rechargeable disposable, and it's the most popular Alibarbar model at Vapor Lane." },
    { q: "How long does an Alibarbar last?", a: "The Ingot 9000 delivers around 9,000 puffs, the Upload 25K up to 25,000 and the Pandora 7000 around 7,000." },
    { q: "Does Vapor Lane deliver Alibarbar across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
  elfbar: [
    { q: "What Elf Bar models does Vapor Lane stock?", a: "The ElfX disposable and the ElfLiq nic salt range." },
    { q: "Does Vapor Lane deliver Elf Bar across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
  geekbar: [
    { q: "What is the highest-puff Geek Bar at Vapor Lane?", a: "The Meloso 30K reaches up to 30,000 puffs. The Pulse X 25K delivers 25,000 and the Pulse 9000 / Meloso MAX 9000 around 9,000." },
    { q: "Are Geek Bar disposables rechargeable?", a: "Yes — the Pulse and Meloso ranges are rechargeable for consistent flavour to the last puff." },
    { q: "Does Vapor Lane deliver Geek Bar across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
  lostmary: [
    { q: "How many puffs does a Lost Mary BM6000 last?", a: "Around 6,000 puffs. The MO5000 and OS5000 are around 5,000, and the MC25000 up to 25,000." },
    { q: "Does Vapor Lane deliver Lost Mary across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
  uwell: [
    { q: "What is Uwell best known for?", a: "The Caliburn pod system — a Vapor Lane favourite for clean, consistent flavour — plus the Crown and Valyrian tank lines." },
    { q: "Does Vapor Lane deliver Uwell across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
  vaporesso: [
    { q: "What Vaporesso devices does Vapor Lane stock?", a: "The Gen, Luxe and Armour mod lines plus the XROS pod range — from everyday pods to high-wattage mods." },
    { q: "Does Vapor Lane deliver Vaporesso across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
  voopoo: [
    { q: "What VooPoo devices does Vapor Lane stock?", a: "The Drag, Argus and Vinci ranges plus the rechargeable Argus Bar Pro Max disposable." },
    { q: "Is the VooPoo Argus Bar Pro Max rechargeable?", a: "Yes — it's a rechargeable disposable with around 6,000 puffs." },
    { q: "Does Vapor Lane deliver VooPoo across Australia?", a: "Yes — fast courier delivery across Australia, with a minimum order of A$100." },
  ],
};

function parsePuffs(v) {
  if (v == null) return null;
  const m = String(v).replace(/,/g, "").match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

// Charger chaque leaf une fois pour récupérer specs + prix par id.
const leafCache = new Map();
const fullById = new Map();
for (const s of search) {
  if (!s.file) continue;
  if (!leafCache.has(s.file)) {
    try {
      leafCache.set(s.file, readJson(join(PUBLIC_DATA, s.file)));
    } catch {
      leafCache.set(s.file, null);
    }
  }
  const leaf = leafCache.get(s.file);
  if (!leaf) continue;
  for (const p of leaf.products ?? []) fullById.set(p.id, p);
}

const out = {
  brands: brandsJson.map((b) => {
    const slug = b.slug;
    const label = b.label;
    // produits réels de la marque
    const prods = search.filter((p) => (p.brand || "").trim() === label);
    // table appareils : uniquement path[0]==="e-cigarettes"
    const deviceProds = prods.filter((p) => p.path?.[0] === "e-cigarettes");

    // agréger par série
    const seriesMap = new Map();
    for (const p of deviceProds) {
      const full = fullById.get(p.id);
      const specs = full?.specs || {};
      const key = p.series || p.name || "Other";
      let row = seriesMap.get(key);
      if (!row) {
        row = {
          name: key,
          count: 0,
          puffs: parsePuffs(specs.puff_count),
          price: p.price_aud,
          rechargeable: !!(specs.charging_port && specs.charging_port !== "None"),
        };
        seriesMap.set(key, row);
      }
      row.count++;
      if (row.puffs == null) row.puffs = parsePuffs(specs.puff_count);
      if (row.price == null) row.price = p.price_aud;
      if (!row.rechargeable && specs.charging_port && specs.charging_port !== "None") {
        row.rechargeable = true;
      }
    }
    const series = [...seriesMap.values()].sort((a, b) => b.count - a.count);
    for (const r of series) {
      r.per1000 =
        r.puffs && r.price != null
          ? Math.round((r.price / r.puffs) * 1000 * 100) / 100
          : null;
    }

    // grille produits (parité SPA) : les appareils d'abord, max 24
    const ordered = [...deviceProds, ...prods.filter((p) => p.path?.[0] !== "e-cigarettes")];
    const products = ordered.slice(0, 24).map((p) => ({
      id: p.id,
      name: p.name,
      price_aud: p.price_aud,
      thumb: p.thumb || null,
      url: `/product/${encodeURIComponent(p.id)}/`,
    }));

    return {
      slug,
      label,
      count: prods.length,
      deviceCount: deviceProds.length,
      intro: INTRO[slug] || `${label} — a trusted brand in the Vapor Lane catalogue.`,
      series,
      faq: FAQ[slug] || [],
      products,
    };
  }),
};

mkdirSync(dirname(OUT), { recursive: true });
const text = JSON.stringify(out, null, 2).replace(/\n/g, "\r\n") + "\r\n";
writeFileSync(OUT, text, "utf8");
console.log(`brand-products.json : ${out.brands.length} marques (CRLF)`);
for (const b of out.brands) {
  console.log(`  ${b.slug} (${b.label}) : ${b.deviceCount}/${b.count} appareils, ${b.series.length} séries, ${b.products.length} produits grille`);
}