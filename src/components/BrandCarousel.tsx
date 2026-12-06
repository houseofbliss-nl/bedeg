import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { brandImage, onImageError } from "@/lib/data";

/*
 * Carrousel de marques façon auvaper (relevé à la source 06/12,
 * `carousel-images-with-text`) : tuiles 4 par ligne desktop (gap 22px),
 * zoom au survol, flèches rondes dans le head, mobile = slide.
 * Nos marques, nos logos.
 */

interface Brand {
  slug: string;
  label: string;
}

export function BrandCarousel() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    fetch("/data/brands.json")
      .then((r) => r.json())
      .then((data) => setBrands(data))
      .catch(() => setBrands([]));
  }, []);

  const updateArrows = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateArrows();
  }, [brands]);

  const scrollBy = (mult: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: mult * el.clientWidth * 0.8, behavior: "smooth" });
  };

  if (brands.length === 0) return null;

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between px-4 md:px-6">
        <h2 className="vl-carousel-head-title text-[#F4F4F5] uppercase">
          Top Brands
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

      <div
        ref={scrollerRef}
        onScroll={updateArrows}
        className="vl-carousel-scroll flex gap-[22px] px-4 md:px-6"
      >
        {brands.map((b) => (
          <Link
            key={b.slug}
            to="/products/e-cigarettes"
            search={{ brand: b.label }}
            className="vl-carousel-tile w-[86vw] max-w-[360px] sm:w-[calc((100%-22px)/2)] lg:w-[calc((100%-66px)/4)]"
          >
            <div
              className="vl-carousel-tile__image bg-[#F4F4F5]"
              style={{ aspectRatio: "3 / 2" }}
            >
              <img
                src={brandImage(b.slug)}
                alt={b.label}
                loading="lazy"
                onError={onImageError}
                style={{ objectFit: "contain", padding: "18%" }}
              />
            </div>
            <div className="vl-carousel-tile__title font-bold tracking-[0.08em] uppercase">
              {b.label}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
