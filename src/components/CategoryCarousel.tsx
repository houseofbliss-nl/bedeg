import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { categoryImage, onImageError } from "@/lib/data";
import {
  MORE_NAV,
  VAPE_STORE_NAV,
  type NavItem,
} from "@/lib/shopNav";

/*
 * Carrousel de catégories façon auvaper (relevé à la source 06/12,
 * `carousel-images-with-text`) : tuiles 4 par ligne desktop (gap 22px),
 * zoom image ×1.06 au survol, flèches rondes dans le head, mobile = slide.
 *
 * 09/12 — même principe que la sidebar : les tuiles suivent les groupes
 * VAPE STORE (types d'appareils) puis MORE PRODUCTS (rayons dérivés), agencés
 * exactement comme le tiroir/header (src/lib/shopNav.ts). Liens toujours
 * construits depuis les slugs réels.
 * Contenus 100 % à nous (nos catégories, nos images).
 */

// Image d'une tuile : sous-cat (sub-<slug>.webp) quand l'item porte un search.sub
// (Disposable, Mod & Kit…), sinon l'image du rayon parent (cat-<slug>.webp).
function tileImage(item: NavItem): string {
  if ("search" in item && item.search?.sub) {
    return `/images/cat/sub-${item.search.sub}.webp`;
  }
  return categoryImage(item.to.replace(/^\/products\//, ""));
}

// Lien d'une tuile — mêmes slugs + search que la nav (jamais depuis un label).
function tileLink(item: NavItem) {
  return {
    params: { category: item.to.replace(/^\/products\//, "") },
    search: item.search ?? {},
  };
}

function Tile({ item }: { item: NavItem }) {
  const { params, search } = tileLink(item);
  return (
    <Link
      to="/products/$category"
      params={params}
      search={search}
      className="vl-carousel-tile w-[86vw] max-w-[360px] sm:w-[calc((100%-22px)/2)] lg:w-[calc((100%-66px)/4)]"
    >
      <div
        className="vl-carousel-tile__image bg-[#0b0b0f]"
        style={{ aspectRatio: "3 / 2" }}
      >
        <img
          src={tileImage(item)}
          alt={item.label}
          loading="lazy"
          onError={onImageError}
        />
      </div>
      <div className="vl-carousel-tile__title capitalize text-[15px]">
        {item.label}
      </div>
    </Link>
  );
}

function TileScroller({ items, ariaLabel }: { items: NavItem[]; ariaLabel: string }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [paused, setPaused] = useState(false);

  const updateArrows = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateArrows();
  }, [items.length]);

  // Auto-défilement façon auvaper (Splide : autoplay="true" autoplay-speed="5")
  // — le carrousel avance seul toutes les 5 s, en boucle (fin → retour au début),
  // et marque une pause dès que la souris est dessus pour laisser naviguer.
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      const el = scrollerRef.current;
      if (!el || el.scrollWidth <= el.clientWidth) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
      if (atEnd) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        el.scrollBy({ left: el.clientWidth * 0.8, behavior: "smooth" });
      }
    }, 5000);
    return () => clearInterval(id);
  }, [paused]);

  const scrollBy = (mult: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: mult * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div className="flex items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-3">
          <h2 className="vl-carousel-head-title text-[#F4F4F5] uppercase">
            {ariaLabel}
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label={`Scroll ${ariaLabel} left`}
            disabled={!canPrev}
            className="vl-arrow-circle"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label={`Scroll ${ariaLabel} right`}
            disabled={!canNext}
            className="vl-arrow-circle"
          >
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onScroll={updateArrows}
        className="vl-carousel-scroll flex gap-[22px] px-4 md:px-6"
      >
        {items.map((item) => (
          <Tile key={item.label} item={item} />
        ))}
      </div>
    </div>
  );
}

export function CategoryCarousel() {
  const groups: { title: string; items: NavItem[] }[] = [
    { title: "Vape Store", items: VAPE_STORE_NAV },
    { title: "More Products", items: MORE_NAV },
  ];

  return (
    <section className="space-y-10">
      {groups.map((g) => (
        <div key={g.title} className="space-y-6">
          <TileScroller key={g.title} items={g.items} ariaLabel={g.title} />
        </div>
      ))}
    </section>
  );
}