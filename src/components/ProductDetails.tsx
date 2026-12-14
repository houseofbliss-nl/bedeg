import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, ChevronDown, ChevronRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { SpecificationsTable } from "./SpecificationsTable";
import { ProductCard } from "./ProductCard";
import { cleanFlavorName, SAVEUR_WORD } from "@/lib/flavor";
import { useMyList } from "@/lib/storage";
import { toast } from "sonner";
import { PACK_SIZES, packPrice } from "@/lib/pricing";
import { QuantitySelector } from "./QuantitySelector";
import {
  compareAtPrice,
  formatPrice,
  loadLeafFile,
  loadMeta,
  loadSearchIndex,
  onImageError,
  productDetail,
} from "@/lib/data";

/*
 * Fiche produit façon auvaper — transposée de la source (06/12, `/products/<slug>`,
 * section `main-product-info`) :
 *  - layout 2 colonnes desktop : galerie gauche (sticky) / colonne infos droite.
 *  - colonne infos (`.product-info.product__column-sticky`) :
 *    fil d'Ariane (Home / … / nom produit grisé), titre `product-title`
 *    (27px desktop / 20px mobile, Montserrat), prix `.price__sale`
 *    (sale or + regular barré gris + « Save $X »), line de séparation,
 *    Quantity + bouton plein largeur (`product-form__submit button--full-width`
 *    → « Add to My List »), puis Description dépliée en bas.
 *  - MODÈLE à la source : 1 page par saveur, AUCUN sélecteur de variantes rendu
 *    sur les jetables (config thème swatch non affichée) → on conserve notre
 *    route 1 page/saveur, refonte visuelle seule.
 *    Contenu 100 % à nous et véridique ; orange auvaper → or #FFC72C.
 */

/*
 * La fiche a-t-elle droit au sélecteur de saveur ?
 *  - Jetables (e-cigarettes/disposables) & e-liquides : TOUJOURS.
 *  - Pods (pods-cartridges & e-cigarettes/pod-systems) : seulement pour les
 *    marques IGET / Gunnpod / VOOM (décision utilisatrice 06/12).
 *  - Autre catégorie (mods, vaporizers, coils, batteries, accessoires, CBD…) :
 *    fiche unique, PAS de sélecteur.
 */
function isFlavorEligible(path: string[], brand: string): boolean {
  const top = path[0] ?? "";
  const sub = path[1] ?? "";
  // Jetables + e-liquides : tout est éligible
  if (top === "e-liquids") return true;
  if (top === "e-cigarettes" && sub === "disposables") return true;
  // Pods : uniquement marques autorisées
  const isPod =
    top === "pods-cartridges" ||
    (top === "e-cigarettes" && (sub === "pod-systems" || sub === "pods"));
  if (isPod) {
    const ok = ["IGET", "Gunnpod", "VOOM"];
    return ok.some((b) => b.toLowerCase() === (brand || "").toLowerCase());
  }
  return false;
}

/*
 * Une fiche "appareil nu" (device seul, sans saveur) ne doit PAS apparaître
 * comme une option de saveur dans le sélecteur. Ex.: "MOSS - POD ONLY",
 * "MOSS - KIT" (l'appareil), "Moss" (nu). Détecté quand le nom ne porte
 * qu'un appareil, pas une saveur. */
function isBareDevice(
  name?: string,
  brand?: string,
  series?: string,
  familyNames?: string[],
): boolean {
  if (!name) return false;
  const n = name.trim();
  if (!n) return false;
  // "MOSS - POD ONLY" / "MOSS - KIT" : appareil seul, pas une saveur
  if (/\b(pod only|kit)\b/i.test(n) && !SAVEUR_WORD.test(n)) return true;
  // Nom réduit à la marque OU à la série seule (ex. "Moss" pour la série "Moss")
  // = appareil nu, pas une saveur.
  const lows = [brand, series]
    .filter(Boolean)
    .map((s) => (s as string).toLowerCase().trim());
  const low = n.toLowerCase();
  if (lows.includes(low)) return true;
  // Nom = un seul mot sans mot-saveur, et ce mot est le modèle : il sert de
  // préfixe aux saveurs de la famille (ex. "Moss" devant "Moss Cherry
  // Pomegranate", "Bar" devant "Bar Black Forest"). = appareil nu.
  if (familyNames && familyNames.length && !SAVEUR_WORD.test(n)) {
    if (!/\s/.test(n)) {
      const prefix = low + " ";
      if (familyNames.some((o) => o !== n && o.toLowerCase().startsWith(prefix)))
        return true;
    }
  }
  // Nom sans mot-saveur portant un mot technique d'appareil/format
  // (disposable, pod, kit, device, vape, puffs, pack, pcs, shortfill,
  // salts, nic, ml/mg…) ou un modèle chiffré → appareil nu / pack, pas une
  // saveur. Ex. : "Orion Bar Disposable (10,000 Puffs)", "MAX Pod Vape
  // Device", "Smash 6000 Puffs", "100ml Shortfill", "BC5000", "Pandora 7K
  // 10 Pcs". "Rock Bar" (bonbon) n'a ni mot technique ni chiffre → gardé.
  if (!SAVEUR_WORD.test(n)) {
    if (/\b(disposables?|pods?|kits?|devices?|vapes?|puffs?|pcs|packs?|shortfill|salts?|nic)\b|\d{2,}\s*(?:ml|mg)\b|[a-z]{1,4}\d{2,}/i.test(n))
      return true;
  }
  // Nom = série privée de son modèle (ex. "CUVIE SLICK" pour la série
  // "Cuvie Slick 6000") → appareil nu, pas une saveur.
  const sLow = (series || "").toLowerCase().trim();
  if (sLow && sLow.startsWith(low + " ") && !SAVEUR_WORD.test(n)) return true;
  // Nom = sous-ensemble de la série sans mot-saveur (ex. "Pro Max" pour la
  // série "Argus Bar Pro Max") → appareil nu (le modèle seul).
  if (sLow && !SAVEUR_WORD.test(n)) {
    const seriesWords = sLow.split(" ").filter((w) => w.length > 1);
    const nameWords = low.split(" ").filter((w) => w.length > 1);
    if (nameWords.length && nameWords.every((w) => seriesWords.includes(w)))
      return true;
  }
  return false;
}

export function ProductDetails({ product }: { product: Product }) {
  // Nombre de pièces du pack (Pack saving) — [1,2,3,5,10]
  const [pack, setPack] = useState<number>(1);
  // Une saveur par pièce du pack (id produit). Longueur = pack.
  const [flavors, setFlavors] = useState<string[]>([product.id]);
  // Toutes les saveurs sœurs de la famille (même marque+série+prix)
  const [familyFlavors, setFamilyFlavors] = useState<Product[]>([product]);
  // Fiche unique (pas de sélecteur de saveur) : quantité simple
  const [qty, setQty] = useState<number>(1);
  // La fiche a-t-elle droit au sélecteur de saveur (catégorie jetable/e-liquide,
  // ou pod de marque IGET/Gunnpod/VOOM) ? Sinon → fiche unique.
  const [flavorEligible, setFlavorEligible] = useState<boolean>(false);
  const { add, addPack } = useMyList();
  const [related, setRelated] = useState<Product[]>([]);
  const [crumbs, setCrumbs] = useState<{ label: string; slug: string }[]>([]);

  // Produit prévisualisé : la 1re saveur choisie du pack (gauche du titre/prix).
  const activeProduct =
    familyFlavors.find((f) => f.id === (flavors[0] ?? product.id)) ?? product;
  const activeCompare = compareAtPrice(activeProduct);
  const activeSave =
    activeCompare != null
      ? +(activeCompare - (activeProduct.price_aud ?? 0)).toFixed(2)
      : null;

  // Pack total DÉGRESSIF (règle historique « plus il y a de pièces, moins le
  // prix unitaire ») : chaque fiche d'une famille partage le MÊME prix (le
  // regroupement famille = marque+série+prix), donc le pack de N pièces coûte
  // packPrice(unité, N) quel que soit le détail des saveurs choisies.
  // C'est aussi le calcul du panier (lineTotal) et du message Telegram.
  const packTotal = packPrice(activeProduct.price_aud, pack);
  // Prix UNITAIRE DÉGRESSIF affiché sur chaque champ saveur du pack :
  // pack 1 → prix plein (54.99), pack 2 → 100/2 = 50.00, pack 3 → 130/3 = 43.33…
  const packUnit = packTotal != null ? packTotal / pack : activeProduct.price_aud;

  // Garder `flavors` aligné sur le nombre de pièces du pack : étendre ou réduire.
  useEffect(() => {
    setFlavors((prev) => {
      let next = prev.slice(0, pack);
      while (next.length < pack) next.push(product.id);
      return next;
    });
  }, [pack, product.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const idx = await loadSearchIndex();
      const hit = idx.find((s) => s.id === product.id);
      if (!hit) return;
      // Fil d'Ariane : libellés amiaux depuis meta.json, liens construits depuis
      // les SLUGS réels (jamais reconstruits depuis un libellé affiché).
      const meta = await loadMeta();
      if (cancelled) return;
      const labelOf = new Map<string, string>();
      for (const cat of meta.categories) {
        labelOf.set(cat.slug, cat.label);
        for (const sub of cat.subcategories) {
          labelOf.set(sub.slug, sub.label);
          for (const ss of sub.sub_subcategories) labelOf.set(ss.slug, ss.label);
        }
      }
      const crumbList = hit.path.map((slug) => ({
        slug,
        label: labelOf.get(slug) ?? slug.replace(/-/g, " "),
      }));
      const leaf = await loadLeafFile(hit.file);
      if (cancelled || !leaf) return;
      const all = leaf.products;
      const curIdx = all.findIndex((p) => p.id === product.id);
      const total = all.length;
      const seen = new Set<string>();
      const pool: Product[] = [];
      for (let i = 1; i <= 5; i++) {
        const b = all[((curIdx - i) + total) % total];
        const a = all[(curIdx + i) % total];
        if (b.id !== product.id && !seen.has(b.id)) { seen.add(b.id); pool.push(b); }
        if (a.id !== product.id && !seen.has(a.id)) { seen.add(a.id); pool.push(a); }
      }
      // Les saveurs de la MÊME famille sont déjà toutes dans le sélecteur de saveur
      // sur cette page → hors de « You May Also Like » (sinon redondant).
      // Seuls des produits d'autres familles restent, pris au hasard.
      const family = (p: Product) => `${p.brand}${p.series}`;
      const rest = pool
        .filter((p) => family(p) !== family(product))
        .sort(() => Math.random() - 0.5);
      setRelated(rest);
      setCrumbs(crumbList);
      setFlavorEligible(isFlavorEligible(hit.path, product.brand));
      setQty(1);

      // Saveurs sœurs de la famille : TOUTES les fiches même marque+série+prix,
      // dans TOUTE la collection (search.json) — une famille peut chevaucher
      // plusieurs fichiers/catégories (ex. IGET BAR Plus : disposables + pods).
      // La distinction entre les 2 séries Gunnpod (Moss / MOSS-Kit) est déjà
      // portée par série + prix → chaque série reste dans SON coin.
      const allIdx = await loadSearchIndex();
      const familyEntries = allIdx.filter(
        (s) =>
          s.brand === product.brand &&
          s.series === product.series &&
          s.price_aud === product.price_aud,
      );
      // Charger chaque fiche complète de la famille
      const uniqueFiles = [...new Set(familyEntries.map((s) => s.file))];
      const leaves = (
        await Promise.all(uniqueFiles.map((f) => loadLeafFile(f)))
      ).filter(Boolean) as NonNullable<Awaited<ReturnType<typeof loadLeafFile>>>[];
      const familyIds = new Set(familyEntries.map((s) => s.id));
      const fullFlavors: Product[] = [];
      for (const leaf of leaves) {
        for (const p of leaf.products) {
          if (familyIds.has(p.id)) fullFlavors.push(p);
        }
      }
      // Déduplique par id (même produit peut apparaître une seule fois)
      const seenFlavors = new Set<string>();
      // ⚠️ Les fiches "appareil nu" (device seul, sans saveur) ne sont PAS des
      // saveurs → exclues du sélecteur (ex. "MOSS - POD ONLY", "MOSS - KIT",
      // "Moss"). La fiche reste accessible via sa propre /product/$id.
      const uniqueFlavors = fullFlavors.filter((p) => {
        if (seenFlavors.has(p.id)) return false;
        seenFlavors.add(p.id);
        return !isBareDevice(p.name, p.brand, p.series, fullFlavors.map((f) => f.name));
      });
      if (cancelled) return;
      setFamilyFlavors(uniqueFlavors.length ? uniqueFlavors : [product]);
      // Recalibrer les saveurs choisies (l'état peut réferencer une fiche retirée)
      setFlavors((prev) => {
        const valid = prev.filter((id) => seenFlavors.has(id));
        if (valid.length === 0) return [product.id];
        while (valid.length < pack) valid.push(valid[valid.length - 1]);
        return valid.slice(0, Math.max(1, pack));
      });
    })();
    return () => { cancelled = true; };
  }, [product.id]);

  // Crumbs du path produit ; si vide (path inconnu), on ne montre que Home → nom.
  const crumbsToShow = crumbs.filter((c) => c.slug && c.label);

  return (
    <article className="pb-8">
      {/* 2 colonnes desktop : galerie gauche / infos droite — façon .product grid-cols-2-desktop */}
      <div className="lg:grid lg:grid-cols-2 lg:gap-12 lg:max-w-6xl lg:mx-auto lg:px-8 lg:pt-8">

        {/* Galerie gauche — .product__media-wrapper (sticky desktop) */}
        <div className="w-full lg:sticky lg:top-24 lg:self-start">
          <div className="aspect-square w-full overflow-hidden bg-[#121116]">
            <img
              src={productDetail(activeProduct)}
              alt={activeProduct.name}
              onError={onImageError}
              fetchPriority="high"
              width={900}
              height={900}
              className="h-full w-full object-contain"
            />
          </div>
        </div>

        {/* Colonne infos droite — .product-info.product__column-sticky */}
        <div className="px-4 md:px-6 lg:px-0 space-y-5 pt-4 lg:pt-0 lg:mt-2">
          {/* Fil d'Ariane — Home / catégorie / sous-cat / nom produit grisé */}
          <nav className="flex items-center gap-1.5 text-xs text-[#9CA3AF] capitalize flex-wrap">
            <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
            {crumbsToShow.map((c, i) => {
              // Chaque niveau du path = un lien (slugs réels) ; le nom produit
              // est ajouté à la fin, grisé, après le dernier chevron.
              const catSlug = crumbsToShow[0]?.slug;
              const subSlug = crumbsToShow[1]?.slug;
              const linkSearch =
                i === 0
                  ? {}
                  : i === 1
                    ? { sub: c.slug }
                    : { sub: subSlug ?? "", subsub: c.slug };
              return (
                <span key={i} className="flex items-center gap-1.5">
                  <ChevronRight className="h-3 w-3 text-[#71717A]" />
                  <Link
                    to="/products/$category"
                    params={{ category: catSlug ?? "" }}
                    search={linkSearch}
                    className="text-[#FFC72C] hover:underline capitalize"
                  >
                    {c.label}
                  </Link>
                </span>
              );
            })}
            <span className="flex items-center gap-1.5">
              <ChevronRight className="h-3 w-3 text-[#71717A]" />
              <span className="text-[#71717A] truncate max-w-[160px] md:max-w-[240px]">
                {product.name}
              </span>
            </span>
          </nav>

          {/* Titre — .product-title : 27px desktop / 20px mobile */}
          {product.brand && (
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFC72C]">
              {product.brand}
              {product.series ? ` · ${product.series}` : ""}
            </p>
          )}
          <h1 className="font-title text-[20px] lg:text-[27px] font-bold text-[#F4F4F5] leading-tight">
            {activeProduct.name}
          </h1>

          {/* Prix façon auvaper — .price__sale sale_origin_save : sale or + barré + Save */}
          <div className="flex items-center gap-3">
            <span className="text-[26px] lg:text-[30px] font-bold text-[#FFC72C] leading-none">
              {formatPrice(activeProduct.price_aud)}
            </span>
            {activeCompare != null && (
              <>
                <span className="text-[18px] font-semibold text-[#9CA3AF] line-through leading-none">
                  {formatPrice(activeCompare)}
                </span>
                {activeSave != null && activeSave > 0 && (
                  <span className="bg-[#FFC72C] text-[#0B0B0F] text-[13px] font-bold px-2.5 py-1 leading-none">
                    Save {formatPrice(activeSave)}
                  </span>
                )}
              </>
            )}
          </div>

          {/* Ligne de séparation — façon auvaper */}
          <div className="border-t border-[#26262E]" />

          {/* Pack saving + sélecteurs de saveur par pièce — façon auvaper pack
              (uniquement pour les fiches éligibles : jetables, e-liquides,
              pods IGET/Gunnpod/VOOM). Sinon fiche unique + quantité simple. */}
          <div className="space-y-4 pt-1">
            {flavorEligible && familyFlavors.length > 1 ? (
              <>
                {/* Choix du pack (nombre de pièces) */}
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-[14px] font-semibold text-[#F4F4F5]">Pack</span>
                  <div className="inline-flex items-center gap-1">
                    {PACK_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setPack(size)}
                        className={`min-w-[40px] h-10 px-2 text-[13px] font-bold transition-colors border ${
                          pack === size
                            ? "bg-[#FFC72C] text-[#0B0B0F] border-[#FFC72C]"
                            : "bg-[#14141A] text-[#F4F4F5] border-[#26262E] hover:border-[#3A3A44]"
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sélecteur de saveur pour chaque pièce du pack */}
                <div className="space-y-2.5">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#FFC72C]">
                    Choose a flavor for each item ({pack})
                  </p>
                  {flavors.map((fid, index) => {
                    const chosen = familyFlavors.find((f) => f.id === fid) ?? familyFlavors[0];
                    // Une option par saveur affichée : deux fiches de la même
                    // famille peuvent porter la même saveur (ex. "Berry Ice -
                    // Crown Bar" et "Berry Ice - PRO MAX - Crown Bar") → on ne
                    // garde que la première, et on remappe value dessus.
                    const canon: Record<string, Product> = {};
                    for (const f of familyFlavors) {
                      const label = cleanFlavorName(f.name, f.brand, f.series).toLowerCase();
                      if (!canon[label]) canon[label] = f;
                    }
                    const chosenId =
                      canon[cleanFlavorName(chosen.name, chosen.brand, chosen.series).toLowerCase()]
                        ?.id ?? chosen.id;
                    return (
                      <div
                        key={`${fid}-${index}`}
                        className="flex items-center gap-2.5 border border-[#26262E] bg-[#14141A] px-2.5 py-1.5"
                      >
                        <span className="text-[11px] font-bold text-[#9CA3AF] shrink-0 w-10">
                          N°{index + 1}
                        </span>
                        <div className="relative flex-1">
                          <select
                            value={chosenId}
                            onChange={(e) =>
                              setFlavors((prev) =>
                                prev.map((id, n) => (n === index ? e.target.value : id)),
                              )
                            }
                            className="w-full h-9 appearance-none bg-[#1C1C24] border border-[#3A3A44] px-3 pr-8 text-[13px] text-[#F4F4F5] cursor-pointer"
                          >
                            {Object.values(canon).map((f) => (
                              <option key={f.id} value={f.id} className="bg-[#14141A]">
                                {cleanFlavorName(f.name, f.brand, f.series)}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                        </div>
                        <span className="text-[12px] font-bold text-[#FFC72C] shrink-0">
                          {formatPrice(packUnit)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    // Pack dégressif : toutes les fiches d'une famille partagent
                    // le même prix → le pack de N pièces coûte packPrice(unité, N)
                    // quel que soit le mélange. Si toutes les pièces = la même
                    // saveur → add(id, pack) (fusion par id, historique) ; sinon
                    // → addPack : UNE ligne portant toutes les saveurs choisies,
                    // lineTotal applique la dégressivité de la même façon.
                    const resolved = flavors
                      .map((fid) => familyFlavors.find((f) => f.id === fid))
                      .filter(Boolean) as Product[];
                    const flavorIds = resolved.map((f) => f.id);
                    const same = flavorIds.every((id) => id === flavorIds[0]);
                    if (same) {
                      add(flavorIds[0], flavorIds.length);
                    } else {
                      addPack(flavorIds[0], flavorIds.length, flavorIds);
                    }
                    const label = resolved.length === 1
                      ? cleanFlavorName(resolved[0].name, resolved[0].brand, resolved[0].series)
                      : `${resolved.length} items`;
                    toast.success(`Added pack of ${pack} to your cart (${label})`);
                  }}
                  className="w-full h-12 inline-flex items-center justify-center gap-2 bg-[#FFC72C] text-[#0B0B0F] text-[15px] font-bold uppercase tracking-[0.06em] rounded-none hover:opacity-90 transition-opacity"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  Add {pack > 1 ? `Pack of ${pack}` : "to My Cart"}
                </button>
              </>
            ) : (
              <>
                {/* Fiche unique : quantité simple + Add */}
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[14px] font-semibold text-[#F4F4F5]">Quantity</span>
                  <QuantitySelector value={qty} onChange={setQty} min={1} />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    add(product.id, qty);
                    toast.success(
                      `Added ${qty} × ${product.name} to your cart`,
                    );
                  }}
                  className="w-full h-12 inline-flex items-center justify-center gap-2 bg-[#FFC72C] text-[#0B0B0F] text-[15px] font-bold uppercase tracking-[0.06em] rounded-none hover:opacity-90 transition-opacity"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.5} />
                  {qty > 1 ? `Add ${qty} to My Cart` : "Add to My Cart"}
                </button>
              </>
            )}
          </div>

          {/* Description dépliée — nos infos véridiques + specs, en bas (façon auvaper) */}
          <section className="space-y-5 pt-3">
            <div>
              <h2 className="text-[22px] lg:text-[26px] font-title font-bold text-[#F4F4F5]">
                Description
              </h2>
              <p className="text-[15px] text-[#9CA3AF] mt-2 leading-relaxed">
                {activeProduct.name} from {activeProduct.brand}
                {activeProduct.series ? `, ${activeProduct.series} series` : ""}. Browse the
                technical details below for flavor, nicotine strength, puff count and capacity.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="bg-[#1C1C24] border border-[#26262E] px-4 py-3.5">
                <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#FFC72C]">
                  Delivery
                </p>
                <p className="text-[14px] text-[#F4F4F5] mt-1.5 leading-snug">
                  🛵 Local courier delivery — usually 30 min to 2 hrs, or via Australia Post.
                </p>
              </div>
              <div className="bg-[#1C1C24] border border-[#26262E] px-4 py-3.5">
                <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#FFC72C]">
                  Payment
                </p>
                <p className="text-[14px] text-[#F4F4F5] mt-1.5 leading-snug">
                  Save 15% when you pay with crypto or a gift card.
                </p>
              </div>
            </div>

            {flavorEligible && familyFlavors.length > 1 && (
              <div>
                <h3 className="text-[18px] font-title font-bold text-[#F4F4F5]">Pack total</h3>
                <p className="text-[14px] text-[#9CA3AF] mt-1.5 leading-relaxed">
                  {pack} × {formatPrice(packUnit)} ={" "}
                  <span className="text-[#FFC72C] font-bold">
                    {formatPrice(packTotal)}
                  </span>
                  <span className="ml-1.5 text-[#D4AF37] text-[13px] font-semibold">
                    {pack > 1 &&
                    activeProduct.price_aud != null &&
                    packTotal != null &&
                    packTotal < activeProduct.price_aud * pack
                      ? `(save ${Math.round(
                          (1 - packTotal / (activeProduct.price_aud * pack)) * 100,
                        )}%)`
                      : null}
                  </span>
                </p>
              </div>
            )}

            <div>
              <h3 className="text-[18px] font-title font-bold text-[#F4F4F5]">
                Core Technical Specifications
              </h3>
              <div className="mt-3">
                <SpecificationsTable specs={activeProduct.specs} />
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* You May Also Like — full width below the 2-col grid, façon
          TrendingProducts (grille statique, PAS de carrousel horizontal) */}
      {related.length > 0 && (
        <section className="mt-6 px-4 md:px-6 space-y-5">
          {/* En-tête façon featured-collection__title-group : titre uppercase */}
          <div className="flex items-center justify-between gap-4">
            <h2 className="vl-carousel-head-title text-[#F4F4F5] uppercase">
              You May Also Like
            </h2>
          </div>

          {/* Grille statique 2 colonnes mobile / 5 colonnes desktop, façon auvaper */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
