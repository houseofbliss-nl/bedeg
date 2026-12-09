import { Link } from "@tanstack/react-router";

/*
 * Bannière promo (deal) façon auvaper — transposée de la source (06/12,
 * `event-promotion` « AUVAPER Bonus Deal ») : bannière centrée, cadre interne
 * décalé de 10px (bordure fine), titre + lignes d'offre avec liens
 * « Shop Now ». Contenus 100 % à nous (min A$100, -15 % crypto, livraison
 * 30 min–2 h, authenticité).
 */

const OFFERS = [
  {
    name: "A$100 minimum",
    deal: "— courier delivery usually 30 min–2 hrs",
    to: "/products/$category",
    params: { category: "e-cigarettes" },
    search: { sub: "disposables" },
    cta: "Shop Vapes",
  },
  {
    name: "Crypto payment",
    deal: "— get 15% off at checkout",
    to: "/products/$category",
    params: { category: "e-liquids" },
    cta: "Shop E-Liquids",
  },
  {
    name: "100% authentic",
    deal: "— genuine products from top brands",
    to: "/products/$category",
    params: { category: "pods-cartridges" },
    cta: "Shop Pods",
  },
] as const;

export function PromoBanner() {
  return (
    <section className="px-4 md:px-6">
      <div className="relative w-full py-7 md:py-9 px-5 md:px-10 flex items-center justify-center flex-wrap gap-x-10 gap-y-6 text-center">
        {/* Cadre interne décalé (façon auvaper : border + margin 10px) — purement décoratif,
            ne doit PAS intercepter les clics (pointer-events-none) sinon il recouvre les liens. */}
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none border border-[#FFC72C]/70"
          style={{ margin: 10 }}
        />

        <h2 className="vl-carousel-head-title relative z-[1] text-[#F4F4F5] uppercase shrink-0">
          Vapor Lane Deals
        </h2>

        <div className="advc-event-promotion__banner__right relative z-[1] flex flex-wrap items-center justify-center gap-x-8 gap-y-4 max-w-2xl">
          {OFFERS.map((o) => (
            <p key={o.name} className="m-0 text-sm md:text-[15px] text-[#F4F4F5]">
              <strong className="text-[#FFFFFF] font-semibold">{o.name}</strong>{" "}
              <span className="text-[#FFC72C] font-medium">{o.deal}</span>{" "}
              <Link
                to={o.to}
                params={o.params}
                search={o.search ?? {}}
                className="inline-block mt-1 ml-1 bg-[#FFC72C] text-[#0B0B0F] font-title font-medium px-3 py-1.5 text-[12px] uppercase tracking-[0.08em] hover:opacity-85 transition-opacity"
              >
                {o.cta}
              </Link>
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
