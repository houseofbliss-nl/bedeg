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
    '<meta name="geo.placename" content="Australia" />',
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
    '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet" />',
    `<script type="module" crossorigin src="${jsSrc}"></script>`,
    `<link rel="stylesheet" crossorigin href="${cssHref}">`,
  ].filter(Boolean);
  if (jsonld) {
    parts.push(`<script type="application/ld+json">${JSON.stringify(jsonld)}</script>`);
  }
  return parts.join("\n    ");
}

function buildPage({ title, desc, canonical, hreflangPath, jsonld, seoBlock, noindex }) {
  const html = [
    "<!DOCTYPE html>",
    '<html lang="en-AU">',
    "  <head>",
    "    <script>document.documentElement.classList.add(\"js\")</script>",
    "    " + headMeta({ title, desc, canonical, hreflangPath, jsonld, noindex }),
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
    <p>Vapor Lane delivers vape products, e-liquids and accessories across Australia via courier.</p>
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
  const descBase = `${p.brand ? p.brand + " " : ""}${name}`.slice(0, 118);
  const desc =
    (price ? `${descBase} — ${price}. ` : `${descBase}. `) +
    "Fast courier delivery across Australia.";

  const seoBlock = `
  <section class="seo-block">
    <h1>${esc(name)}</h1>
    ${p.brand ? `<p><strong>Brand:</strong> ${esc(p.brand)}</p>` : ""}
    ${price ? `<p><strong>Price:</strong> ${esc(price)}</p>` : ""}
    ${p.image?.card || p.image?.thumb ? `<p><img src="${esc(p.image?.card || p.image?.thumb)}" alt="${esc(name)}" width="420" height="420" /></p>` : ""}
    <p>Buy ${esc(name)} from Vapor Lane. ${catLabel ? esc(catLabel) + " — " : ""}Fast courier delivery across Australia.</p>
    <p><a href="${SITE}/">Vapor Lane</a></p>
  </section>
`;

  writePage(
    `product/${encodeURIComponent(id)}/index.html`,
    buildPage({
      title: `${name.slice(0, 52)} — Vapor Lane`,
      desc,
      canonical: `${SITE}/product/${encodeURIComponent(id)}/`,
      hreflangPath: `/product/${encodeURIComponent(id)}/`,
      jsonld: [productLd(p, catLabel), breadcrumbLd(["Home", catLabel || "Products"])],
      seoBlock,
    }),
  );
  nProd++;
}

console.log(`prerender : home + ${nProd} produits (CRLF)`);