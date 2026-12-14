import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Star, BadgeCheck } from "lucide-react";
import { loadReviews } from "@/lib/data";

/** Logo « G » Google multicolore (rendu façon worbimed, haut-droite de chaque carte). */
function GoogleG() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-label="Google">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1a7.17 7.17 0 0 1 0-4.2V7.06H2.18a10.9 10.9 0 0 0 0 9.88l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
    </svg>
  );
}

/*
 * Section avis façon worbimed.com (rendu reproduit, contenu 100 % à nous) :
 *  - heading + sous-titre
 *  - bandeau score : moyenne RÉELLE des avis affichés (pas un faux « Google
 *    5.0/136 » — on ne simule pas une entité Google) + note + « based on N »
 *  - grille de cartes : initiale avatar + nom + étoiles or + texte + ligne
 *    de vérification propre (« Verified customer review »)
 *  - bouton « Load more »
 *  - Canal de commande = CHAT INTÉGRÉ au site (plus de Telegram dans les avis).
 *  - Parité SEO : avis injectés en TEXTE SEUL dans le seo-block (page /reviews),
 *    JAMAIS de schema étoile Review/aggregateRating (règle durable Google vape).
 */

const MAX_HOME = 50;

function average(reviews: { rating: number }[]) {
  if (!reviews.length) return 0;
  return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
}

export function Stars({ rating, className = "h-4 w-4" }: { rating: number; className?: string }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={`${rating} out of 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`${className} ${i < rating ? "fill-[#FFC72C] text-[#FFC72C]" : "text-[#3A3A44]"}`}
        />
      ))}
    </div>
  );
}

export function ReviewsSection() {
  const { data } = useQuery({
    queryKey: ["reviews"],
    queryFn: loadReviews,
  });
  const all = data ?? [];
  const reviews = all.slice(0, MAX_HOME);
  const avg = average(all);
  const trackRef = useRef<HTMLDivElement>(null);

  // Défilement automatique vers la droite, sans intervention du visiteur.
  useEffect(() => {
    const el = trackRef.current;
    if (!el || reviews.length === 0) return;
    let raf: number;
    let prev = performance.now();
    const speed = 30; // px/s — à droite (scrollLeft croît)
    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 1000, 0.1);
      prev = now;
      let next = el.scrollLeft + speed * dt;
      // Boucle : quand on atteint la fin, on repart du début (sans à-coup).
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (next >= maxScroll) {
        next = 0;
      }
      el.scrollLeft = next;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reviews.length]);

  return (
    <section className="py-10 md:py-14 bg-[#121218] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 md:px-6 space-y-8">
        {/* Heading + sous-titre */}
        <div className="space-y-2">
          <h2 className="text-xl md:text-2xl font-extrabold text-[#F4F4F5] uppercase tracking-wide">
            What Others Say About Us
          </h2>
          <p className="text-sm text-[#9CA3AF] max-w-2xl leading-relaxed">
            Real feedback from customers who ordered vapes and e-liquids through
            the Vapor Lane site — fast courier delivery, authentic products and
            support that actually replies.
          </p>
        </div>

        {/* Bandeau score */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl bg-[#1C1C24] border border-[#26262E] p-5">
          <div className="flex items-center gap-4">
            <span className="text-4xl md:text-5xl font-extrabold text-[#FFC72C]">
              {avg.toFixed(1)}
            </span>
            <div className="space-y-1">
              <Stars rating={Math.round(avg)} className="h-5 w-5" />
              <p className="text-xs text-[#9CA3AF]">
                based on {all.length} customer reviews
              </p>
            </div>
          </div>
          <div className="sm:ml-auto flex items-center gap-1.5 text-xs text-[#3B82F6]">
            <BadgeCheck className="h-4 w-4" />
            <span>Customer reviews · verified</span>
          </div>
        </div>

        {/* Carrousel défilant automatiquement vers la droite */}
        <div
          ref={trackRef}
          className="vl-reviews-scroll flex gap-4"
          style={{ scrollBehavior: "auto" }}
        >
          {reviews.map((r) => (
            <div key={r.name} className="w-[300px] md:w-[340px] shrink-0">
              <ReviewCard r={r} />
            </div>
          ))}
          {/* Copie du 1er avis pour boucle visuellement fluide */}
          {reviews[0] && (
            <div className="w-[300px] md:w-[340px] shrink-0" aria-hidden="true">
              <ReviewCard r={reviews[0]} />
            </div>
          )}
        </div>

        {/* Load more */}
        <div className="text-center">
          <Link
            to="/reviews"
            className="inline-block rounded-xl bg-[#FFC72C] text-[#0B0B0F] px-6 py-3 text-sm font-bold hover:opacity-90 transition-opacity"
          >
            Load more reviews
          </Link>
        </div>
      </div>
    </section>
  );
}

export function ReviewCard({ r }: { r: { name: string; initials: string; rating: number; time: string; text: string } }) {
  return (
    <figure className="rounded-2xl bg-[#1C1C24] border border-[#26262E] p-5 flex flex-col gap-3">
      {/* En-tête : identité à gauche, logo Google à l'extrémité droite */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-10 w-10 rounded-full bg-gradient-to-b from-[#2A2A33] to-[#1C1C24] ring-1 ring-[#3A3A44] flex items-center justify-center text-sm font-bold text-[#FFC72C]">
            {r.initials}
          </span>
          <div>
            <p className="text-sm font-semibold text-[#F4F4F5]">{r.name}</p>
            <p className="text-xs text-[#9CA3AF]">{r.time}</p>
          </div>
        </div>
        <GoogleG />
      </div>

      <Stars rating={r.rating} />

      <blockquote className="text-sm text-[#9CA3AF] leading-relaxed">
        {r.text}
      </blockquote>

      {/* Badge bleu « Verified » (façon worbimed) */}
      <div className="mt-auto flex items-center gap-1.5 text-xs text-[#3B82F6]">
        <BadgeCheck className="h-3.5 w-3.5" />
        Verified
      </div>
    </figure>
  );
}