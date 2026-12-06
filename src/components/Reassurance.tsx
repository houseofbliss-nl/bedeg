import {
  Truck,
  Coins,
  BadgeCheck,
  ShieldCheck,
  MessageCircle,
} from "lucide-react";

/*
 * Bloc avantages façon auvaper — transposé de la source (06/12, section
 * `text-columns-with-images` « What Do We Offer? ») : bande à fond dégradé,
 * titre de section sombre centré, items 5 colonnes desktop / 2 mobile,
 * visuel carré centré + titre + texte court centrés. Fond dégradé jaune→orange
 * chez auvaper → chez nous dégradé OR #FFC72C (noir #0B0B0F pour les textes).
 * Contenus 100 % à nous et véridiques (aucun texte auvaper repris).
 */

const BENEFITS = [
  {
    icon: Truck,
    title: "Courier Delivery",
    body: "Hand-delivered by local courier — usually 30 min–2 hrs, or via Australia Post 1–3 days.",
  },
  {
    icon: Coins,
    title: "Minimum A$100",
    body: "Minimum order of A$100 per order, and pay 15% less with crypto at checkout.",
  },
  {
    icon: BadgeCheck,
    title: "100% Authentic",
    body: "Genuine products from the world's top vape brands.",
  },
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    body: "PayID, bank transfer and crypto all accepted.",
  },
  {
    icon: MessageCircle,
    title: "24/7 Support",
    body: "We answer fast, day and night, on every order.",
  },
] as const;

export function Reassurance() {
  return (
    <section
      id="reasons"
      className="bg-gradient-to-b from-[#FFD860] to-[#FFC72C] py-7 md:py-9"
    >
      <div className="max-w-[1400px] mx-auto px-4 md:px-6 space-y-8 md:space-y-10">
        <h2 className="vl-carousel-head-title text-[#0B0B0F] text-center uppercase">
          Why Choose Us
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-x-5 gap-y-8 md:gap-x-10 md:gap-y-10">
          {BENEFITS.map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="text-center">
                <div className="mx-auto w-16 lg:w-20 aspect-square bg-gradient-to-b from-[#2A2A33] to-[#1C1C24] rounded-xl flex items-center justify-center mb-5 ring-1 ring-[#0B0B0F]/25">
                  <Icon className="h-7 w-7 lg:h-8 lg:w-8 text-[#FFC72C]" strokeWidth={1.75} />
                </div>
                <p className="text-[15px] md:text-[16px] font-bold text-[#1A1500] leading-tight">
                  {b.title}
                </p>
                <p className="text-[12px] md:text-[14px] text-[#3B2E00] mt-2 leading-snug max-w-[240px] mx-auto">
                  {b.body}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
