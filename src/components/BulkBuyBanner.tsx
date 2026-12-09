import { Link } from "@tanstack/react-router";

/*
 * Bannière « Bulk Buy — buy more, save more » façon auvaper.
 *
 * Mise en avant (pas une nouvelle logique) : notre PACK SAVING DÉGRESSIF déjà
 * en place sur les fiches (2 pieces, 5, 10 → prix unitaire qui baisse). La
 * bannière par la source auvaper (event-promotion), contenu 100 % à nous.
 *
 * Prix illustrés : prix unitaire réel arrondi à l'entier par souci de clarté —
 * c'est la mécanique packPrice qui s'applique dans le panier (pas un prix
 * affiché ici). Les CTA mènent aux rayons qui portent le pack.
 */

const PACK_TIERS = [
  {
    qty: "Buy 2",
    rate: "1 unit ≈ A$50",
    note: "Save ~9%",
    to: "/products/$category",
    params: { category: "e-cigarettes" },
    search: { sub: "disposables" },
    cta: "Shop Disposables",
  },
  {
    qty: "Buy 5",
    rate: "1 unit ≈ A$40",
    note: "Save ~27%",
    to: "/products/$category",
    params: { category: "e-liquids" },
    cta: "Shop E-Liquids",
  },
  {
    qty: "Buy 10",
    rate: "1 unit ≈ A$35",
    note: "Save ~36%",
    to: "/products/$category",
    params: { category: "pods-cartridges" },
    cta: "Shop Pods",
  },
] as const;

export function BulkBuyBanner() {
  return (
    <section className="px-4 md:px-6">
      <div className="relative w-full py-7 md:py-9 px-5 md:px-10 flex items-center justify-center flex-wrap gap-x-10 gap-y-6 text-center">
        {/* Cadre interne décalé (façon auvaper) — purement décoratif,
            ne DOIT PAS intercepter les clics (pointer-events-none). */}
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none border border-[#FFC72C]/70"
          style={{ margin: 10 }}
        />

        <h2 className="vl-carousel-head-title relative z-[1] text-[#F4F4F5] uppercase shrink-0">
          Bulk Buy
        </h2>

        <div className="relative z-[1] flex flex-wrap items-center justify-center gap-x-8 gap-y-4 max-w-2xl">
          {PACK_TIERS.map((t) => (
            <p key={t.qty} className="m-0 text-sm md:text-[15px] text-[#F4F4F5]">
              <strong className="text-[#FFFFFF] font-semibold">{t.qty}</strong>{" "}
              <span className="text-[#FFC72C] font-medium">— {t.rate}</span>{" "}
              <span className="text-[#9CA3AF]">{t.note}</span>{" "}
              <Link
                to={t.to}
                params={t.params}
                search={t.search ?? {}}
                className="inline-block mt-1 ml-1 bg-[#FFC72C] text-[#0B0B0F] font-title font-medium px-3 py-1.5 text-[12px] uppercase tracking-[0.08em] hover:opacity-85 transition-opacity"
              >
                {t.cta}
              </Link>
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}