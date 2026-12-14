/**
 * prerender.mjs — Vapor Lane (puffstorea420.shop)
 *
 * Prerendu statique : génère, pour chaque URL importante, un `dist/<path>/index.html`
 * avec un `<head>` SEO complet (title, meta desc, canonical slash final, geo AU,
 * hreflang en-AU + x-default, favicon, JSON-LD) + un `<section class="seo-block">`
 * masqué quand `.js` est actif (double couche SPA/statique).
 *
 * Règles (cahier des charges SEO T0) :
 *  - parité SPA/statique (mêmes ids, mêmes liens)
 *  - double couche seo-block : purge avant injection (idempotent)
 *  - geo.country AU + geo.placename + hreflang en-AU sur 100 % des pages
 *  - slash final partout (servi en dist/<path>/index.html, zéro rewrite)
 *  - JSON-LD par type de page (Product + BreadcrumbList produit, Organization+WebSite home)
 *  - CRLF byte-exacte
 *  - jamais de SearchAction factice
 *  - jamais de schema Review/aggregateRating (vape)
 *  - avis = texte seul (bloc statique), pas de schema étoile
 *  - auto-inclusion des nouvelles pages de type (produits depuis search.json)
 *
 * Le template source = la sortie `vite build` (dist/index.html) : on extrait les
 * assets hachés (script + css) et on reconstruit un head par page.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DIST = join(ROOT, "dist");
const PUBLIC_DATA = join(ROOT, "public", "data");

const SITE = "https://puffstorea420.shop";

function readJson(path) {
  if (!existsSync(path)) throw new Error(`Missing data file: ${path}`);
  return JSON.parse(readFileSync(path, "utf8"));
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function crlf(s) {
  return s.replace(/\n/g, "\r\n");
}

function fmtPrice(p) {
  if (p == null || Number.isNaN(p)) return null;
  return `A$ ${Number(p).toFixed(2)}`;
}

// ── Template base (sortie vite) ─────────────────────────────────────────────
const basePath = join(DIST, "index.html");
if (!existsSync(basePath)) {
  throw new Error("dist/index.html introuvable — lance `npm run build` (vite) d'abord.");
}
const baseHtml = readFileSync(basePath, "utf8");

// Extraire les assets hachés
const assetJs = baseHtml.match(/<script[^>]+src="([^"]+\.js)"[^>]*><\/script>/);
const assetCss = baseHtml.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/);
const jsSrc = assetJs ? assetJs[1] : "/assets/index.js";
const cssHref = assetCss ? assetCss[1] : "/assets/index.css";

// ── Constructeurs de head / page ────────────────────────────────────────────
const FAVICON = "https://puffstorea420.shop/images/logo-vapor-lane.jpg";

function headMeta({
  title,
  desc,
  canonical,
  hreflangPath,
  jsonld,
  noindex = false,
  placename = "Australia",
}) {
  const href = SITE + hreflangPath;
  const parts = [
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '<meta http-equiv="content-language" content="en-AU" />',
    '<meta name="language" content="English (Australia)" />',
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}" />`,
    '<meta name="author" content="Vapor Lane" />',
    `<meta name="geo.placename" content="${esc(placename)}" />`,
    '<meta property="og:title" content="' + esc(title) + '" />',
    '<meta property="og:description" content="' + esc(desc) + '" />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="en_AU" />',
    '<meta property="og:url" content="' + esc(canonical) + '" />',
    '<meta name="twitter:card" content="summary" />',
    '<meta name="geo.region" content="AU" />',
    '<meta name="geo.country" content="Australia" />',
    `<link rel="alternate" hreflang="en-AU" href="${esc(href)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${esc(href)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<link rel="icon" href="${FAVICON}" />`,
    noindex ? '<meta name="robots" content="noindex,follow" />' : null,
    '<link rel="preconnect" href="https://fonts.googleapis.com" />',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
    '<link rel="preconnect" href="https://res.cloudinary.com" crossorigin />',
    '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet" />',
    `<script type="module" crossorigin src="${jsSrc}"></script>`,
    `<link rel="stylesheet" crossorigin href="${cssHref}">`,
  ].filter(Boolean);
  if (jsonld) {
    parts.push(`<script type="application/ld+json">${JSON.stringify(jsonld)}</script>`);
  }
  return parts.join("\n    ");
}

function buildPage({ title, desc, canonical, hreflangPath, jsonld, seoBlock, noindex, placename }) {
  const html = [
    "<!DOCTYPE html>",
    '<html lang="en-AU">',
    "  <head>",
    "    <script>document.documentElement.classList.add(\"js\")</script>",
    "    " + headMeta({ title, desc, canonical, hreflangPath, jsonld, noindex, placename }),
    "  </head>",
    "  <body>",
    '    <div id="root"></div>',
    seoBlock || "",
    "  </body>",
    "</html>",
  ]
    .filter((l) => l !== "")
    .join("\n");
  return crlf(html + "\n");
}

function writePage(relPath, html) {
  const out = join(DIST, relPath);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html, "utf8");
}

// ── JSON-LD helpers ─────────────────────────────────────────────────────────
function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    name: "Vapor Lane",
    url: SITE + "/",
    description:
      "Curated vape products for the Australian market. Fast courier delivery across Australia.",
    areaServed: "AU",
    availableLanguage: ["en-AU"],
  };
}

function productLd(p, categoryLabel) {
  const priceRaw =
    p.price_aud != null && !Number.isNaN(p.price_aud)
      ? Number(p.price_aud).toFixed(2)
      : null;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    sku: p.id,
  };
  if (p.image?.card || p.image?.thumb) {
    ld.image = p.image?.card || p.image?.thumb;
  }
  if (priceRaw) {
    ld.offers = {
      "@type": "Offer",
      priceCurrency: "AUD",
      price: priceRaw,
      availability: "https://schema.org/InStock",
      url: `${SITE}/product/${encodeURIComponent(p.id)}/`,
      priceValidUntil: new Date(new Date().setFullYear(new Date().getFullYear() + 1))
        .toISOString()
        .slice(0, 10),
    };
  }
  if (categoryLabel) {
    ld.category = categoryLabel;
  }
  // réduction des clés undefined
  for (const k of Object.keys(ld)) {
    if (ld[k] === undefined) delete ld[k];
  }
  return ld;
}

function breadcrumbLd(items) {
  const list = items.map((label, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: label,
  }));
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: list,
  };
}

// ── Chargement des données ──────────────────────────────────────────────────
const meta = readJson(join(PUBLIC_DATA, "meta.json"));
const search = readJson(join(PUBLIC_DATA, "search.json"));

// Index des labels de catégorie par slug (pour le breadcrumb produit)
const labelBySlug = new Map();
function indexLabels(cat, parentLabel) {
  labelBySlug.set(cat.slug, cat.label);
  for (const sub of cat.subcategories ?? []) {
    labelBySlug.set(sub.slug, sub.label);
    for (const ss of sub.sub_subcategories ?? []) {
      labelBySlug.set(ss.slug, ss.label);
    }
  }
}
for (const c of meta.categories ?? []) indexLabels(c);

// Index des produits complets : charger chaque leaf une fois, indexer par id
const productsById = new Map();
const leafFiles = new Set();
for (const s of search) {
  if (s.file) leafFiles.add(s.file);
}
for (const file of leafFiles) {
  const leaf = readJson(join(PUBLIC_DATA, file));
  for (const p of leaf.products ?? []) {
    productsById.set(p.id, p);
  }
}
// Les produits de search.json sans leaf complet existent déjà par id (au pire
// on utilise l'entrée search). On complète depuis search pour les champs manquants.
const searchById = new Map(search.map((s) => [s.id, s]));

// ── Index pour le maillage interne (T1) ─────────────────────────────────────
// produitsParMarque / produitsParCategorie : pour le bloc « You may also like ».
const byBrand = new Map();
const byCategory = new Map();
for (const p of productsById.values()) {
  const brand = (p.brand || "").trim();
  if (brand) {
    if (!byBrand.has(brand)) byBrand.set(brand, []);
    byBrand.get(brand).push(p);
  }
  const cat = catOf(p);
  if (cat) {
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat).push(p);
  }
}

// Rotation déterministe par slug (leçon VapeSpot) : chaque page liste une
// sélection différente mais stable d'un build à l'autre.
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Catégorie (path[0]) d'un produit : vient de search.json, PAS de la leaf
// (la leaf a `path` undefined). searchById a été construit depuis search.
function catOf(p) {
  if (Array.isArray(p.path) && p.path[0]) return p.path[0];
  const s = searchById.get(p.id);
  return s && Array.isArray(s.path) && s.path[0] ? s.path[0] : null;
}

// Sélectionne jusqu'à `max` produits « You may also like » : même marque d'abord
// (max 2), puis même catégorie. 1 produit/marque d'abord (leçon ef4e4be : sur la
// fiche produit, le filtre appareil est sans objet — on reste sur le catalogue réel).
function alsoLike(p, max = 3) {
  const id = p.id;
  const brand = (p.brand || "").trim();
  const cat = catOf(p);
  const picked = [];
  const used = new Set([id]);

  const pool = [];
  if (brand && byBrand.has(brand)) pool.push(...byBrand.get(brand).filter((x) => x.id !== id));
  if (cat && byCategory.has(cat)) pool.push(...byCategory.get(cat).filter((x) => x.id !== id));

  // rotation : on démarre la lecture à un offset déterministe basé sur le slug
  const offset = hashStr(id) % Math.max(1, pool.length);
  for (let i = 0; i < pool.length && picked.length < max; i++) {
    const cand = pool[(offset + i) % pool.length];
    if (used.has(cand.id)) continue;
    if (picked.some((x) => x.brand === cand.brand && x.series === cand.series)) continue; // évite doublon série
    used.add(cand.id);
    picked.push(cand);
  }
  return picked;
}

// Alias de clés specs (le catalog utilise des noms de clés variables selon la
// catégorie : puff_count / puffs / puff, e-liquid_capacity / e-liquid_capacity_ml / capacity…).
// Groupe de spécs : [aliases, libellé court]. Le libellé rend la meta desc lisible
// et SEO (« 300 puffs », « 2.8 mL », « 5% nic », « 550mAh ») au lieu de valeurs nues.
const DESC_SPEC_PRIORITY = [
  { aliases: ["puff_count", "puffs", "puff"], label: "puffs" },
  { aliases: ["e-liquid_capacity", "e-liquid_capacity_ml", "volume", "capacity"], label: "mL" },
  { aliases: ["nicotine_strength", "nicotine"], label: "nic" },
  { aliases: ["battery_capacity", "battery_capacity_mah", "battery"], label: "mAh" },
];
const DESC_SUFFIX = "Fast courier delivery across Australia.";
function specValue(specs, aliases) {
  for (const a of aliases) {
    const v = specs[a];
    if (v != null && String(v) !== "") return String(v);
  }
  return null;
}
function productDesc(p) {
  const name = p.name || "";
  const brand = p.brand ? `${p.brand} ` : "";
  const price = fmtPrice(p.price_aud);
  let s = `${brand}${name}`;
  if (price && s.length + 4 + price.length <= 96) s += ` — ${price}`;
  const specs = p.specs || {};
  for (const g of DESC_SPEC_PRIORITY) {
    const v = specValue(specs, g.aliases);
    if (v == null) continue;
    // skip si la valeur porte déjà le label (ex « 800mAh » + label « mAh » → doublon)
    const hasLabel = g.label && v.toLowerCase().includes(g.label.toLowerCase());
    const piece = ` ${v}${hasLabel ? "" : " " + g.label}`;
    if (s.length + piece.length + DESC_SUFFIX.length + 2 <= 158) s += piece;
  }
  return (s + ". " + DESC_SUFFIX).slice(0, 158);
}

// Titre produit ≤58, anti-doublon marque.
function productTitle(p) {
  const name = p.name || "";
  // si le nom contient déjà la marque, on n'ajoute pas « — Vapor Lane » complet ;
  // on garde « — Vapor Lane » comme suffixe de marque (personnalisation Vapor Lane).
  const maxName = 58 - 13; // 13 = " — Vapor Lane"
  const core = name.length > maxName ? name.slice(0, maxName - 1).trimEnd() + "…" : name;
  return `${core} — Vapor Lane`;
}

// ── Produits trending (pour le maillage home / villes / catégories) ─────────
const trendingRaw = existsSync(join(PUBLIC_DATA, "trending.json"))
  ? JSON.parse(readFileSync(join(PUBLIC_DATA, "trending.json"), "utf8"))
  : null;
const trendingProducts = Array.isArray(trendingRaw)
  ? trendingRaw
  : (trendingRaw?.products ?? []);

function trendingLinksHtml(max, heading) {
  const list = trendingProducts.slice(0, max);
  if (!list.length) return "";
  return `
    <h2>${esc(heading)}</h2>
    <ul>
      ${list
        .map((p) => {
          const price = fmtPrice(p.price_aud);
          return `<li><a href="${SITE}/product/${encodeURIComponent(p.id)}/">${esc(p.name)}</a>${price ? ` — ${esc(price)}` : ""}</li>`;
        })
        .join("\n      ")}
    </ul>`;
}

// ── Avis clients (T6) — contenu texte seul, jamais de schema étoile ─────────
const reviewsRaw = existsSync(join(PUBLIC_DATA, "reviews.json"))
  ? JSON.parse(readFileSync(join(PUBLIC_DATA, "reviews.json"), "utf8"))
  : { reviews: [] };
const reviews = Array.isArray(reviewsRaw) ? reviewsRaw : (reviewsRaw.reviews ?? []);

function reviewsSeoHtml(list) {
  if (!list.length) return "";
  return list
    .map(
      (r) =>
        `<div class="review"><p><strong>${esc(r.name)}</strong> — ${r.rating} out of 5, ${esc(r.time)}</p><p>${esc(r.text)}</p></div>`,
    )
    .join("\n    ");
}

// ── Génération : home ───────────────────────────────────────────────────────
const homeSeoBlock = `
  <section class="seo-block">
    <h1>Vapor Lane — Premium Vape Catalogue</h1>
    <p>Curated vape products for the Australian market. Fast courier delivery across Australia.</p>
    <h2>Shop by category</h2>
    <ul>
      ${(meta.categories ?? [])
        .map(
          (c) =>
            `<li><a href="${SITE}/products/${esc(c.slug)}/">${esc(c.label)}</a></li>`,
        )
        .join("\n      ")}
    </ul>
    <h2>Popular brands</h2>
    <ul>
      ${(["iget", "alibarbar", "elfbar", "geekbar", "lostmary", "uwell", "vaporesso", "voopoo", "aspire"])
        .map(
          (b) =>
            `<li><a href="${SITE}/brands/${esc(b)}/">${esc(b)}</a></li>`,
        )
        .join("\n      ")}
    </ul>
    ${trendingLinksHtml(10, "Popular products")}
    <p>Vapor Lane delivers vape products, e-liquids and accessories across Australia via courier.</p>
    <h2>What others say about us</h2>
    ${reviewsSeoHtml(reviews.slice(0, 3))}
    <p><a href="${SITE}/reviews/">Read all customer reviews</a></p>
  </section>
`;

writePage(
  "index.html",
  buildPage({
    title: "Vapor Lane — Premium Vape Catalogue",
    desc: "Curated vape products for the Australian market. Fast courier delivery across Australia.",
    canonical: SITE + "/",
    hreflangPath: "/",
    jsonld: organizationLd(),
    seoBlock: homeSeoBlock,
  }),
);

// ── Génération : avis (T6) — /reviews/ ──────────────────────────────────────
// Contenu TEXTE SEUL (règle durable : jamais de Review/aggregateRating schema).
if (reviews.length) {
  const reviewsSeo = `
  <section class="seo-block">
    <h1>What Others Say About Us</h1>
    <p>Honest feedback from customers who ordered vapes and e-liquids through Vapor Lane — fast courier delivery, genuine products and 24/7 support.</p>
    ${reviewsSeoHtml(reviews)}
    <p>Order in under two minutes on the site. Pay by card, PayID, bank transfer or crypto (15% off with crypto). Minimum order A$100.</p>
    <p><a href="${SITE}/">Vapor Lane</a> · <a href="${SITE}/brands/">Vape brands</a></p>
  </section>
`;
  writePage(
    "reviews/index.html",
    buildPage({
      title: "Customer Reviews | Vapor Lane",
      desc: "Read what customers say about ordering vapes and e-liquids from Vapor Lane — fast courier delivery, authentic products and 24/7 support.",
      canonical: SITE + "/reviews/",
      hreflangPath: "/reviews/",
      jsonld: [breadcrumbLd(["Home", "Customer Reviews"])],
      seoBlock: reviewsSeo,
    }),
  );
}

// ── Génération : catégories (T2) ─────────────────────────────────────────────
// Seulement les 10 catégories de niveau racine `/products/<slug>/` (voir note
// generate-sitemap : les sous-catégories ?sub= ne peuvent pas être servies
// distinctement en statique).
//  - leaf (cat.file) → ItemList produits + cartes
//  - picker (pas de file) → ItemList de sous-catégories (liens ?sub=/?subsub=)
function itemListLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: it.url,
    })),
  };
}

function loadLeafProducts(file) {
  if (!file) return [];
  try {
    const leaf = readJson(join(PUBLIC_DATA, file));
    return leaf.products ?? [];
  } catch {
    return [];
  }
}

let nCat = 0;
for (const cat of meta.categories ?? []) {
  const slug = cat.slug;
  const label = cat.label || slug;
  const catUrl = `${SITE}/products/${encodeURIComponent(slug)}/`;

  // ── Leaf : ItemList produits (jusqu'à 50 comme la SPA) ──
  if (cat.file) {
    const products = loadLeafProducts(cat.file);
    const items = products.slice(0, 50).map((p) => ({
      name: p.name,
      url: `${SITE}/product/${encodeURIComponent(p.id)}/`,
    }));
    const priceHint = products[0]?.price_aud != null ? fmtPrice(products[0].price_aud) : null;
    const seoBlock = `
  <section class="seo-block">
    <h1>${esc(label)} | Vapor Lane Australia</h1>
    <p>Shop ${products.length} ${esc(label)} products at Vapor Lane. ${priceHint ? `From ${esc(priceHint)}. ` : ""}Fast courier delivery across Australia.</p>
    <ul>
      ${products
        .slice(0, 50)
        .map(
          (p) =>
            `<li><a href="${SITE}/product/${encodeURIComponent(p.id)}/">${esc(p.name)}</a></li>`,
        )
        .join("\n      ")}
    </ul>
    ${products.length > 50 ? `<p><a href="${catUrl}">View all ${products.length} ${esc(label)} products</a></p>` : ""}
    ${trendingLinksHtml(6, "Popular products right now")}
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;
    writePage(
      `products/${slug}/index.html`,
      buildPage({
        title: `${label} | Vapor Lane Australia`,
        desc: `Shop ${products.length} ${label.toLowerCase()} products at Vapor Lane. Fast courier delivery across Australia.`,
        canonical: catUrl,
        hreflangPath: `/products/${slug}/`,
        jsonld: [
          itemListLd(items),
          breadcrumbLd(["Home", label]),
        ],
        seoBlock,
      }),
    );
    nCat++;
    continue;
  }

  // ── Picker : ItemList de sous-catégories (liens ?sub=) ──
  const subs = (cat.subcategories ?? []).map((s) => ({
    name: s.label || s.slug,
    url: `${catUrl}?sub=${encodeURIComponent(s.slug)}`,
    count: s.count ?? 0,
  }));
  const seoBlock = `
  <section class="seo-block">
    <h1>${esc(label)} | Vapor Lane Australia</h1>
    <p>Browse ${cat.count ?? 0} ${esc(label.toLowerCase())} products at Vapor Lane, fast courier delivery across Australia.</p>
    <h2>Categories</h2>
    <ul>
      ${subs
        .map(
          (s) =>
            `<li><a href="${esc(s.url)}">${esc(s.name)} (${s.count})</a></li>`,
        )
        .join("\n      ")}
    </ul>
    ${trendingLinksHtml(6, "Popular products right now")}
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;
  writePage(
    `products/${slug}/index.html`,
    buildPage({
      title: `${label} | Vapor Lane Australia`,
      desc: `Browse ${cat.count ?? 0} ${label.toLowerCase()} products at Vapor Lane. Fast courier delivery across Australia.`,
      canonical: catUrl,
      hreflangPath: `/products/${slug}/`,
      jsonld: [
        itemListLd(subs.map((s) => ({ name: s.name, url: s.url }))),
        breadcrumbLd(["Home", label]),
      ],
      seoBlock,
    }),
  );
  nCat++;
}

// ── Génération : marques (T3) ───────────────────────────────────────────────
// Lit public/data/brand-products.json (généré par generate-brand-data.mjs,
// source unique de la PARITÉ SPA/statique). Pour chaque marque : page
// dist/brands/<slug>/index.html + un hub dist/brands/index.html.
function fmtPer1000(v) {
  if (v == null) return null;
  return `A$${Number(v).toFixed(2)} / 1000 puffs`;
}

function brandSeriesTableHtml(series) {
  const rows = series
    .map((s) => {
      const price = fmtPrice(s.price);
      const puffs = s.puffs != null ? `${s.puffs.toLocaleString("en-AU")} puffs` : "—";
      const per1000 = s.per1000 != null ? fmtPer1000(s.per1000) : "—";
      const recharg = s.rechargeable ? "Yes" : "No";
      return `      <tr>
        <td>${esc(s.name)}</td>
        <td>${esc(puffs)}</td>
        <td>${price ? esc(price) : "—"}</td>
        <td>${esc(per1000)}</td>
        <td>${esc(recharg)}</td>
      </tr>`;
    })
    .join("\n");
  return `
  <table>
    <thead>
      <tr>
        <th>Series</th>
        <th>Puffs</th>
        <th>Price</th>
        <th>Value</th>
        <th>Rechargeable</th>
      </tr>
    </thead>
    <tbody>
${rows}
    </tbody>
  </table>`;
}

function faqLd(faq) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

const brandProducts = existsSync(join(PUBLIC_DATA, "brand-products.json"))
  ? JSON.parse(readFileSync(join(PUBLIC_DATA, "brand-products.json"), "utf8"))
  : { brands: [] };

let nBrand = 0;

// Hub /brands/ (index des marques)
{
  const hubSeo = `
  <section class="seo-block">
    <h1>Vape Brands Australia — IGET, Alibarbar, Geek Bar &amp; More</h1>
    <p>Explore the vape brands stocked at Vapor Lane — the disposables and devices Australian vapers trust. Fast courier delivery across Australia.</p>
    <ul>
      ${brandProducts.brands
        .map(
          (b) =>
            `<li><a href="${SITE}/brands/${esc(b.slug)}/">${esc(b.label)} — ${b.count} products</a></li>`,
        )
        .join("\n      ")}
    </ul>
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;
  const hubItems = brandProducts.brands.map((b, i) => ({
    name: b.label,
    url: `${SITE}/brands/${encodeURIComponent(b.slug)}/`,
  }));
  writePage(
    "brands/index.html",
    buildPage({
      title: "Vape Brands Australia — IGET, Alibarbar, Geek Bar & More",
      desc: "Explore the vape brands stocked at Vapor Lane — the disposables and devices Australian vapers trust. Fast courier delivery across Australia.",
      canonical: SITE + "/brands/",
      hreflangPath: "/brands/",
      jsonld: [itemListLd(hubItems), breadcrumbLd(["Home", "Brands"])],
      seoBlock: hubSeo,
    }),
  );
  nBrand++;
}

// Pages par marque
for (const b of brandProducts.brands) {
  const label = b.label;
  const slug = b.slug;
  const url = `${SITE}/brands/${encodeURIComponent(slug)}/`;

  const seriesHtml = b.series.length ? brandSeriesTableHtml(b.series) : "";
  const gridHtml = b.products.length
    ? `
    <h2>${esc(label)} products at Vapor Lane</h2>
    <ul>
      ${b.products
        .map((p) => {
          const price = fmtPrice(p.price_aud);
          return `<li><a href="${SITE}${p.url}">${esc(p.name)}</a>${price ? ` — ${esc(price)}` : ""}</li>`;
        })
        .join("\n      ")}
    </ul>`
    : "";
  const faqHtml = b.faq.length
    ? `
    <h2>Frequently asked questions</h2>
    <ul>
      ${b.faq
        .map((f) => `<li><strong>${esc(f.q)}</strong><br />${esc(f.a)}</li>`)
        .join("\n      ")}
    </ul>`
    : "";

  const seoBlock = `
  <section class="seo-block">
    <h1>${esc(label)} — Vape Products at Vapor Lane</h1>
    <p>${esc(b.intro)}</p>
    ${seriesHtml ? `<h2>${esc(label)} device range</h2>\n${seriesHtml}` : ""}
    ${gridHtml}
    ${faqHtml}
    <p><a href="${SITE}/brands/">All vape brands at Vapor Lane</a></p>
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;

  const desc = `Shop ${label} vapes at Vapor Lane — ${b.deviceCount} ${b.deviceCount === 1 ? "device" : "devices"} in stock. ${b.series.length ? b.series[0]?.name + " and more. " : ""}Fast courier delivery across Australia.`;
  const title = `${label} | Vapor Lane Australia`;

  writePage(
    `brands/${slug}/index.html`,
    buildPage({
      title,
      desc: desc.slice(0, 158),
      canonical: url,
      hreflangPath: `/brands/${slug}/`,
      jsonld: [
        itemListLd(b.products.map((p, i) => ({ name: p.name, url: SITE + p.url }))),
        breadcrumbLd(["Home", "Brands", label]),
        ...(b.faq.length ? [faqLd(b.faq)] : []),
      ],
      seoBlock,
    }),
  );
  nBrand++;
}

// ── Génération : villes (T3bis) ─────────────────────────────────────────────
// Lit public/data/city-pages.json (généré par generate-city-data.mjs) + les
// produits trending pour le bloc populaire. URLs /vape-shop/<ville>/.
// LocalBusiness = Vape Shop avec les coordonnées/adresse RÉELLES du hub.
function postalOf(address) {
  const m = String(address || "").match(/(\d{4})\s*,?\s*Australia$/i);
  return m ? m[1] : null;
}
function localBusinessLd(c) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${SITE}/vape-shop/${encodeURIComponent(c.slug)}/#localbusiness`,
    name: "Vapor Lane",
    url: `${SITE}/vape-shop/${encodeURIComponent(c.slug)}/`,
    description: `Vape shop delivery in ${c.city}, ${c.state}. Vapes, e-liquids and accessories with fast courier delivery across Australia.`,
    priceRange: "A$",
    areaServed: "Australia",
  };
  if (c.address) {
    ld.address = {
      "@type": "PostalAddress",
      streetAddress: c.address,
      addressLocality: c.city,
      addressRegion: c.state,
      addressCountry: "AU",
    };
    const pc = postalOf(c.address);
    if (pc) ld.address.postalCode = pc;
  }
  if (c.lat != null && c.lng != null) {
    ld.geo = { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lng };
  }
  return ld;
}

const cityPages = existsSync(join(PUBLIC_DATA, "city-pages.json"))
  ? JSON.parse(readFileSync(join(PUBLIC_DATA, "city-pages.json"), "utf8"))
  : { cities: [] };

const POPULAR_COUNT = 8;
let nCity = 0;
for (const c of cityPages.cities ?? []) {
  const cityUrl = `${SITE}/vape-shop/${encodeURIComponent(c.slug)}/`;
  const popular = trendingProducts.slice(0, POPULAR_COUNT);

  const nearbyHtml = c.nearby.length
    ? `
    <h2>Vape delivery nearby</h2>
    <ul>
      ${c.nearby
        .map((n) => `<li><a href="${SITE}/vape-shop/${encodeURIComponent(n.slug)}/">Vape shop ${esc(n.city)}</a></li>`)
        .join("\n      ")}
    </ul>`
    : "";
  const popularHtml = popular.length
    ? `
    <h2>Popular products in ${esc(c.city)}</h2>
    <ul>
      ${popular
        .map((p) => {
          const price = fmtPrice(p.price_aud);
          return `<li><a href="${SITE}/product/${encodeURIComponent(p.id)}/">${esc(p.name)}</a>${price ? ` — ${esc(price)}` : ""}</li>`;
        })
        .join("\n      ")}
    </ul>`
    : "";
  const faqHtml = c.faq.length
    ? `
    <h2>Frequently asked questions</h2>
    <ul>
      ${c.faq
        .map((f) => `<li><strong>${esc(f.q)}</strong><br />${esc(f.a)}</li>`)
        .join("\n      ")}
    </ul>`
    : "";

  const seoBlock = `
  <section class="seo-block">
    <h1>Vape Shop in ${esc(c.city)}, ${esc(c.state)} — Vapor Lane</h1>
    <p>${esc(c.intro)}</p>
    ${c.address ? `<p><strong>Local hub:</strong> ${esc(c.address)}</p>` : ""}
    ${popularHtml}
    ${nearbyHtml}
    ${faqHtml}
    <p><a href="${SITE}/brands/">Vape brands in Australia</a></p>
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;

  const desc = `Vape shop in ${c.city}, ${c.state}. Vapes, e-liquids and accessories delivered fast by courier across Australia. ${c.intro.split(". ").slice(0, 1)}`;
  writePage(
    `vape-shop/${c.slug}/index.html`,
    buildPage({
      title: `Vape Shop in ${c.city}, ${c.state} | Vapor Lane`,
      desc: desc.slice(0, 158),
      canonical: cityUrl,
      hreflangPath: `/vape-shop/${c.slug}/`,
      placename: c.city,
      jsonld: [
        localBusinessLd(c),
        breadcrumbLd(["Home", `Vape Shop ${c.city}`]),
        ...(c.faq.length ? [faqLd(c.faq)] : []),
      ],
      seoBlock,
    }),
  );
  nCity++;
}

// ── Génération : institutionnelles (T5) ─────────────────────────────────────
// About / Delivery / Returns / Contact depuis public/data/institutional.json.
// JSON-LD par type : AboutPage / ContactPage+ContactPoint / FAQPage.
let nInst = 0;
{
  const inst = existsSync(join(PUBLIC_DATA, "institutional.json"))
    ? JSON.parse(readFileSync(join(PUBLIC_DATA, "institutional.json"), "utf8"))
    : { pages: [] };
  for (const page of inst.pages ?? []) {
    const slug = page.slug;
    const url = `${SITE}/${encodeURIComponent(slug)}/`;

    const sectionsHtml = (page.sections ?? [])
      .map(
        (s) => `
    <h2>${esc(s.heading)}</h2>
    <p>${esc(s.body)}</p>`,
      )
      .join("");
    const faqHtml = page.faq?.length
      ? `
    <h2>Frequently asked questions</h2>
    <ul>
      ${page.faq
        .map((f) => `<li><strong>${esc(f.q)}</strong><br />${esc(f.a)}</li>`)
        .join("\n      ")}
    </ul>`
      : "";
    const contactHtml = page.contact
      ? `
    <p><strong>Telegram:</strong> <a href="${esc(page.contact.telegram)}">${esc(page.contact.telegramHandle)}</a></p>`
      : "";

    const seoBlock = `
  <section class="seo-block">
    <h1>${esc(page.h1)}</h1>
    <p>${esc(page.intro)}</p>
    ${contactHtml}
    ${sectionsHtml}
    ${faqHtml}
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;

    // JSON-LD par type de page
    const ld = [];
    if (slug === "contact") {
      const contactPoint = {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: page.contact?.telegram,
        availableLanguage: ["en-AU"],
        areaServed: "AU",
      };
      ld.push({
        "@context": "https://schema.org",
        "@type": "ContactPage",
        name: "Contact Vapor Lane",
        url,
        mainEntity: { "@type": "Organization", name: "Vapor Lane", contactPoint },
      });
    } else if (slug === "about") {
      ld.push({
        "@context": "https://schema.org",
        "@type": "AboutPage",
        name: "About Vapor Lane",
        url,
        description: page.intro,
        mainEntity: {
          "@type": "Organization",
          name: "Vapor Lane",
          description: page.intro,
          areaServed: "AU",
          availableLanguage: ["en-AU"],
        },
      });
    }
    ld.push(breadcrumbLd(["Home", page.label]));
    if (page.faq?.length) ld.push(faqLd(page.faq));

    writePage(
      `${slug}/index.html`,
      buildPage({
        title: `${page.label} | Vapor Lane`,
        desc: (page.intro || "").slice(0, 158),
        canonical: url,
        hreflangPath: `/${slug}/`,
        jsonld: ld,
        seoBlock,
      }),
    );
    nInst++;
  }
}

// ── Génération : guides (T7) ────────────────────────────────────────────────
// /guides/ (liste) + /guides/<slug>/ (articles). JSON-LD Article+FAQPage
// + Breadcrumb, geo/hreflang, seo-block texte (Google) — pas de schema étoile.
let nGuide = 0;
{
  const guidesData = existsSync(join(PUBLIC_DATA, "guides.json"))
    ? JSON.parse(readFileSync(join(PUBLIC_DATA, "guides.json"), "utf8"))
    : { guides: [] };
  const guides = guidesData.guides ?? [];

  // Liste /guides/
  if (guides.length) {
    const listItems = guides
      .map(
        (g) =>
          `<li><a href="${SITE}/guides/${esc(g.slug)}/">${esc(g.title)}</a></li>`,
      )
      .join("\n      ");
    const guideIndexSeo = `
  <section class="seo-block">
    <h1>Vape Guides</h1>
    <p>Practical answers to the questions Australian vapers ask most — puff counts, charging, spotting fakes and picking the right flavour. Written by the Vapor Lane team from real experience selling vapes across Australia.</p>
    <h2>All guides</h2>
    <ul>
      ${listItems}
    </ul>
    <p><a href="${SITE}/">Vapor Lane</a> · <a href="${SITE}/brands/">Vape brands</a></p>
  </section>
`;
    writePage(
      "guides/index.html",
      buildPage({
        title: "Vape Guides | Vapor Lane",
        desc: "Practical answers to the questions Australian vapers ask most — puff counts, charging, spotting fakes and choosing the right flavour.",
        canonical: SITE + "/guides/",
        hreflangPath: "/guides/",
        jsonld: [
          itemListLd(guides.map((g) => ({ name: g.title, url: SITE + "/guides/" + g.slug + "/" }))),
          breadcrumbLd(["Home", "Vape Guides"]),
        ],
        seoBlock: guideIndexSeo,
      }),
    );
  }

  // Articles /guides/<slug>/
  for (const g of guides) {
    const url = `${SITE}/guides/${encodeURIComponent(g.slug)}/`;
    const sectionsHtml = (g.sections ?? [])
      .map((s) => `\n    <h2>${esc(s.heading)}</h2>\n    <p>${esc(s.body)}</p>`)
      .join("");
    const relatedHtml = (g.relatedProducts ?? []).length
      ? `\n    <h2>Related products</h2>\n    <ul>\n      ${g.relatedProducts
          .map((p) => `<li><a href="${SITE}/product/${encodeURIComponent(p.id)}/">${esc(p.name)}</a></li>`)
          .join("\n      ")}\n    </ul>`
      : "";
    const faqHtml = g.faq?.length
      ? `\n    <h2>Frequently asked questions</h2>\n    <ul>\n      ${g.faq
          .map((f) => `<li><strong>${esc(f.q)}</strong><br />${esc(f.a)}</li>`)
          .join("\n      ")}\n    </ul>`
      : "";

    const seoBlock = `
  <section class="seo-block">
    <h1>${esc(g.title)}</h1>
    <p>${esc(g.intro)}</p>
    ${sectionsHtml}
    ${relatedHtml}
    ${faqHtml}
    <p><a href="${SITE}/guides/">All vape guides</a> · <a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;

    const ld = [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: g.title,
        description: g.metaDescription || g.intro,
        datePublished: g.date,
        author: { "@type": "Organization", name: "Vapor Lane" },
        publisher: { "@type": "Organization", name: "Vapor Lane" },
        mainEntityOfPage: url,
        inLanguage: "en-AU",
      },
      breadcrumbLd(["Home", "Vape Guides", g.title]),
    ];
    if (g.faq?.length) ld.push(faqLd(g.faq));

    writePage(
      `guides/${g.slug}/index.html`,
      buildPage({
        title: `${g.title} | Vapor Lane`,
        desc: (g.metaDescription || g.intro).slice(0, 158),
        canonical: url,
        hreflangPath: `/guides/${g.slug}/`,
        jsonld: ld,
        seoBlock,
      }),
    );
    nGuide++;
  }
}

// ── Génération : produits ───────────────────────────────────────────────────
let nProd = 0;
for (const s of search) {
  const id = s.id;
  const p = productsById.get(id) || s;
  const name = p.name || s.name;
  if (!name) continue;

  // Breadcrumb : Home > <label de la 1re catégorie du path>
  const pathCat = Array.isArray(s.path) && s.path[0] ? s.path[0] : null;
  const catLabel = pathCat ? labelBySlug.get(pathCat) : null;

  const price = fmtPrice(p.price_aud);
  const desc = productDesc(p);
  const title = productTitle(p);

  // Maillage « You may also like » (T1) — liens texte statiques dans le seo-block
  const related = alsoLike(p, 3);
  const relatedHtml = related.length
    ? `
    <h2>You may also like</h2>
    <ul>
      ${related
        .map(
          (r) =>
            `<li><a href="${SITE}/product/${encodeURIComponent(r.id)}/">${esc(r.name)}</a></li>`,
        )
        .join("\n      ")}
    </ul>`
    : "";

  const seoBlock = `
  <section class="seo-block">
    <h1>${esc(name)}</h1>
    ${p.brand ? `<p><strong>Brand:</strong> ${esc(p.brand)}</p>` : ""}
    ${price ? `<p><strong>Price:</strong> ${esc(price)}</p>` : ""}
    ${p.image?.card || p.image?.thumb ? `<p><img src="${esc(p.image?.card || p.image?.thumb)}" alt="${esc(name)}" width="420" height="420" /></p>` : ""}
    <p>Buy ${esc(name)} from Vapor Lane. ${catLabel ? esc(catLabel) + " — " : ""}Fast courier delivery across Australia.</p>
    ${relatedHtml}
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;

  writePage(
    `product/${encodeURIComponent(id)}/index.html`,
    buildPage({
      title,
      desc,
      canonical: `${SITE}/product/${encodeURIComponent(id)}/`,
      hreflangPath: `/product/${encodeURIComponent(id)}/`,
      jsonld: [productLd(p, catLabel), breadcrumbLd(["Home", catLabel || "Products"])],
      seoBlock,
    }),
  );
  nProd++;
}

console.log(`prerender : home + ${nCat} categories + ${nBrand} marques + ${nCity} villes + ${nInst} institutionnelles + ${reviews.length} avis + ${nGuide} guides + ${nProd} produits (CRLF)`);