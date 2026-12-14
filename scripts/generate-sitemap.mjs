/**
 * generate-sitemap.mjs — Vapor Lane (puffstorea420.shop)
 *
 * Régénère `public/sitemap.xml` + `public/robots.txt` à CHAQUE build, à partir
 * de la source de vérité des données (search.json, meta.json, brands.json).
 *
 * Règles (cahier des charges SEO T0) :
 *  - slash final sur TOUTES les URLs (jamais de 308 bloquant)
 *  - écriture CRLF byte-exacte
 *  - idempotent (relançable, sans doublon)
 *  - lastmod = jour du build
 *  - catégories, sous-catégories, sous-sous-catégories (y compris `?sub=`/`?subsub=`)
 *  - produits (2385), marques (9)
 *
 * Le sitemap obsolète 3052 → 2385 est corrigé ici.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PUBLIC_DATA = join(ROOT, "public", "data");

const SITE = "https://puffstorea420.shop";

function readJson(path) {
  if (!existsSync(path)) throw new Error(`Missing data file: ${path}`);
  return JSON.parse(readFileSync(path, "utf8"));
}

// ── Collecte des URLs (source de vérité) ────────────────────────────────────
const urls = new Set();

function add(loc) {
  // normalise : un seul slash final, jamais d'URL vide
  if (!loc) return;
  if (loc !== "/" && loc.endsWith("/")) loc = loc.replace(/\/+$/, "");
  if (loc !== "/") loc += "/";
  urls.add(SITE + loc);
}

// Home
add("/");

// Produits — search.json est la liste plate exacte (2385)
const search = readJson(join(PUBLIC_DATA, "search.json"));
for (const p of search) {
  if (p && p.id) add(`/product/${p.id}`);
}

// Catégories — meta.json.
// ⚠️ SEULEMENT les 10 catégories de niveau racine `/products/<slug>/` :
// les sous-catégories sont routées en query string (`?sub=`), et un fichier
// statique ne peut pas servir de contenu distinct selon le query string (CF
// ignore le query string pour la résolution de fichier → duplicate content).
// Elles restent accessibles via la SPA et via les liens de la page picker.
const meta = readJson(join(PUBLIC_DATA, "meta.json"));
for (const cat of meta.categories ?? []) {
  add(`/products/${cat.slug}`);
}

// Marques — hub + 9 pages
add("/brands");
const brands = readJson(join(PUBLIC_DATA, "brands.json"));
for (const b of brands) {
  if (b && b.slug) add(`/brands/${b.slug}`);
}

// Villes dédiées — /vape-shop/<slug>/ (T3bis, Option B, 9 capitales/CBD)
const cityPages = readJson(join(PUBLIC_DATA, "city-pages.json"));
for (const c of cityPages.cities ?? []) {
  if (c && c.slug) add(`/vape-shop/${c.slug}`);
}

// Institutionnelles — /about /delivery /returns /contact (T5)
const institutional = readJson(join(PUBLIC_DATA, "institutional.json"));
for (const p of institutional.pages ?? []) {
  if (p && p.slug) add(`/${p.slug}`);
}

// Avis — /reviews (T6)
add("/reviews");

// Guides — /guides + articles (T7)
const guidesData = readJson(join(PUBLIC_DATA, "guides.json"));
add("/guides");
for (const g of guidesData.guides ?? []) {
  if (g && g.slug) add(`/guides/${g.slug}`);
}

// ── Rendu sitemap.xml (CRLF) ────────────────────────────────────────────────
const today = new Date().toISOString().slice(0, 10);
const sorted = [...urls].sort();

function esc(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const lines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
];
for (const u of sorted) {
  lines.push("  <url>");
  lines.push(`    <loc>${esc(u)}</loc>`);
  lines.push(`    <lastmod>${today}</lastmod>`);
  lines.push("    <changefreq>weekly</changefreq>");
  lines.push("    <priority>0.8</priority>");
  lines.push("  </url>");
}
lines.push("</urlset>");

const sitemap = (lines.join("\n") + "\n").replace(/\n/g, "\r\n");
writeFileSync(join(ROOT, "public", "sitemap.xml"), sitemap, "utf8");

// ── robots.txt (CRLF) ────────────────────────────────────────────────────────
const robots = [
  "User-agent: *",
  "Allow: /",
  "Disallow: /my-list",
  "Disallow: /order-summary",
  "",
  `Sitemap: ${SITE}/sitemap.xml`,
  "",
].join("\r\n");
writeFileSync(join(ROOT, "public", "robots.txt"), robots, "utf8");

console.log(`sitemap.xml : ${sorted.length} URLs (CRLF, lastmod ${today})`);
console.log(`robots.txt  : OK`);