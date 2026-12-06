import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { buildNavTree, categoryImage, loadMeta, onImageError } from "@/lib/data";
import type { NavNode } from "@/lib/data";

/*
 * Carrousel de catégories façon auvaper (relevé à la source 06/12,
 * `carousel-images-with-text`) : tuiles 4 par ligne desktop (gap 22px),
 * zoom image ×1.06 au survol, flèches rondes dans le head, mobile = slide.
 * Contenus 100 % à nous (nos catégories, nos images).
 */

export function CategoryCarousel() {
  const [tree, setTree] = useState<NavNode[]>([]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    loadMeta().then((m) => setTree(buildNavTree(m))).catch(() => setTree([]));
  }, []);

  const updateArrows = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateArrows();
  }, [tree]);

  const scrollBy = (mult: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: mult * el.clientWidth * 0.8, behavior: "smooth" });
  };

  if (tree.length === 0) return null;

  return (
    <section className="space-y-6">
      {/* Head façon auvaper : titre + flèches rondes */}
      <div className="flex items-center justify-between px-4 md:px-6">
        <h2 className="vl-carousel-head-title text-[#F4F4F5] uppercase">
          Browse Categories
        </h2>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            aria-label="Scroll left"
            disabled={!canPrev}
            className="vl-arrow-circle"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            aria-label="Scroll right"
            disabled={!canNext}
            className="vl-arrow-circle"
          >
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Scroller : 4 par ligne desktop, slide mobile */}
      <div
        ref={scrollerRef}
        onScroll={updateArrows}
        className="vl-carousel-scroll flex gap-[22px] px-4 md:px-6"
      >
        {tree.map((cat) => {
          return (
            <Link
              key={cat.slug}
              to="/products/$category"
              params={{ category: cat.slug }}
              search={{}}
              className={`vl-carousel-tile w-[86vw] max-w-[360px] sm:w-[calc((100%-22px)/2)] lg:w-[calc((100%-66px)/4)]`}
            >
              <div
                className="vl-carousel-tile__image bg-[#0b0b0f]"
                style={{ aspectRatio: "3 / 2" }}
              >
                <img
                  src={categoryImage(cat.slug)}
                  alt={cat.label}
                  loading="lazy"
                  onError={onImageError}
                />
              </div>
              <div className="vl-carousel-tile__title capitalize text-[15px]">
                {cat.label}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
