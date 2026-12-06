/*
 * Nettoyage des NOMS DE SAVEUR (affichage uniquement — le nom en fiche/URL/
 * panier reste intact). Retire le texte parasite (série, modèle, quantité,
 * mentions techniques) pour ne garder que la saveur.
 * Ex. : "BAR Plus Banana Ice" → "Banana Ice", "Clear Ice - MOSS - POD ONLY"
 * → "Clear Ice", "Crown Bar 15K Hypermax Mango Pineapple Disposable Vape"
 * → "Mango Pineapple".
 * Partagé entre le sélecteur de la page produit, le panier (MyList),
 * l'OrderSummary et le message Telegram.
 */

// Variante bornée (mot complet) : "devICE" ne doit pas compter comme "ice".
export const SAVEUR_WORD = /\b(?:ice|berry|mango|cherry|mint|tobacco|grape|apple|melon|lime|lemon|lemonade|peach|watermelon|strawberry|cola|kiwi|blueberry|shisha|rose|cool|orange|pomegranate|guava|passion|lychee|pineapple|bubblegum|cotton)\b/i;

const CLEAN_PHRASES: string[] = [
  "pod only", "2000 puffs", "bar plus", "bar pro", "crown bar", "pro max", "hypermax",
  "nic salt", "nic salts", "nicotine salt", "e liquid", "e juice",
  "e cigarettes", "e cigarette", "short fill", "shortfill", "disposable",
  "prefilled", "device", "nicotine", "moss", "kit", "bonus", "4 in 1", "edition",
];
const CLEAN_WORDS: string[] = [
  "pods", "pod", "puffs", "puff", "ml", "mg", "0mg", "pcs", "pack", "packs",
  "pk", "liquid", "juice", "nicotine", "nic", "salt", "salts", "shortfill",
  "vape", "flavour", "flavours", "flavor", "flavors", "series", "bundle",
  "bottle", "disposable", "device", "prefilled", "max",
];
// Mots des séries/garants à ne PAS traiter comme parasites (ex. "bar" dans
// "Rock Bar", "pro/plus/max" en modèles).
const STOP_SERIES_WORDS = /^(the|and|with|of|for|x|v2|v3|series|edition|range|sound|original|pro|plus|max|neo|new|old|bar)$/i;
const toFlatWords = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function cleanFlavorName(raw?: string, brand?: string, series?: string): string {
  if (!raw) return raw ?? "";
  const profs = [toFlatWords(brand ?? ""), toFlatWords(series ?? "")].filter(Boolean);
  // Phrases : profil (marque+série) multi-mots + phrases parasites, longest first
  const ranked = [...profs.filter((s) => s.includes(" ")), ...CLEAN_PHRASES]
    .sort((a, b) => b.split(" ").length - a.split(" ").length);
  const phraseRe = new RegExp(
    "(?<![a-z0-9])(" + ranked.map((p) => escRe(p).replace(/ /g, "[\\-\\s]+")).join("|") + ")(?![a-z0-9])",
    "gi",
  );
  // Mots parasites : fixes + mots-modèles de la série (ex. "ingot" dans
  // "Ingot 9000", "smash" dans "Smash 6000") — jamais un mot-saveur.
  // Règle v5 : exclure les premiers mots des phrases parasites (déjà rasés
  // par la phrase, ex. "crown" de "Crown Bar" → ne PAS raser "Crown" dans
  // "Cherry Fiesta Crown Bar") et un mot suivi d'une "queue" (bar/max/plus…)
  // → sinon l'orphelin survivrait ("King Bar" → "Bar").
  const CLEAN_HEADS = new Set(CLEAN_PHRASES.map((p) => p.split(" ")[0]));
  const words = new Set(CLEAN_WORDS);
  for (const s of [brand ?? "", series ?? ""]) {
    const w = toFlatWords(s);
    if (!w || w.length < 3) continue;
    const parts = w.split(" ");
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.length < 3) continue;
      if (SAVEUR_WORD.test(part)) continue;
      if (CLEAN_HEADS.has(part)) continue; // déjà rasé par une phrase
      if (i + 1 < parts.length && STOP_SERIES_WORDS.test(parts[i + 1])) continue; // queue orpheline
      words.add(part);
    }
  }
  // Tirets → espaces (ex. "e-cigarettes", "Apple Cherry-2000 Puffs")
  let n = " " + raw.trim().replace(/[–−—\-]+/g, " ").trim() + " ";
  // Parenthèses → purge (descriptif secondaire, ex. "(Arctic Cool Mint)")
  n = n.replace(/\([^()]*\)/g, " ");
  // Passes répétées : une suppression raccourcit la chaîne et peut faire
  // échouer la phrase suivante → on boucle jusqu'à stabilité.
  for (let pass = 0; pass < 3; pass++) {
    const before = n;
    n = n.replace(phraseRe, " ");
    n = n.replace(/\b[a-z]{1,3}\d{3,}\b/gi, " "); // T9000 / BM6000 / FT12000
    n = n.replace(/\b\d{3,}[a-z]{1,3}\b/gi, " "); // 8000i
    n = n.replace(/\b\d{1,3}(?:[.,]\d{3,})+(?:\s*(?:ml|mg|cbd))?\b/gi, " "); // 16,000
    n = n.replace(/(?<![\d.,])\d{3,}(?:\s*(?:ml|mg|cbd|k|m|pcs|pk))?\b/gi, " "); // 9000 / 200ml
    n = n.replace(/\b\d{1,2}\s*(?:ml|mg|cbd)\b/gi, " "); // 10ml / 20mg
    n = n.replace(/\b\d{1,2}(?:x\d{1,2})\s*(?:ml|mg)\b/gi, " "); // 2x60ml
    n = n.replace(/\b\d{1,2}\s*(?:packs?|pcs|pk)\b/gi, " "); // 10 Pack
    n = n.replace(/\b\d{1,2}\s*x\b/gi, " "); // 5x / 4x (bundles)
    n = n.replace(/\b\d+\s*[kKmM]\b/gi, " "); // 15K / 25k
    n = n.replace(/\b\d+\s*\/\s*\d+\b/gi, " "); // 50/50
    n = n.replace(/\b\d+\s*(?:vg|pg)(?:\s*\/\s*\d+\s*(?:vg|pg))?\b/gi, " "); // 70VG/20PG
    for (const w of words)
      n = n.replace(new RegExp("(^|[^a-z0-9])" + escRe(w) + "($|[^a-z0-9])", "gi"), " ");
    n = n.replace(/[|/\\+]/g, " ");
    n = n.replace(/\(\s*\)/g, "");
    n = n.replace(/-+/g, " ");
    n = n.replace(/\s{2,}/g, " ").trim();
    if (n === before) break;
  }
  // Modèles "Bar" (IGET Bar 3500) : "Bar Blueberry Raspberry" (préfixe) et
  // "Passion Fruit Mango Lime - Bar" (suffixe) → "Bar" est le modèle, pas la
  // saveur. Mais "Rock Bar" (bonbon) doit rester intact → on ne retire "bar"
  // qu'aux bords ET seulement si le reste du nom contient un mot-saveur.
  if (SAVEUR_WORD.test(n)) {
    n = n.replace(/^bar\s+/i, "").replace(/\s+bar$/i, "");
  }
  if (!n) return (series && series.trim()) ? series.trim() : raw.trim();
  return n;
}