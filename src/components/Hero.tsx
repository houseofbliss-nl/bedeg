import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/*
 * Héro carrousel façon auvaper (relevé à la source 06/12).
 * Disposition : slide plein écran avec PHOTO libre de droits en fond
 * (Unsplash licence) recouverte d'un voile sombre, contenu aligné à gauche,
 * centré verticalement — sous-titre Montserrat letter-spacing 0.3em, titre
 * Poppins 600, bouton carré. Autoplay 5 s, flèches gauche/droite, pastilles.
 * Tous les textes sont les nôtres ; les photos sont libres de droits.
 */

const SLIDES: {
  subtitle: string;
  title: string;
  body: string;
  cta: string;
  to: string;
  img: string;
  imgDesktop?: string;
}[] = [
  {
    subtitle: "Aussie Vape Store",
    title: "Premium Disposables & Pods",
    body: "IGET, Alibarbar, Gunnpod, GeekVape & more — 100% authentic products.",
    cta: "Shop Now",
    to: "/products/e-cigarettes",
    img: "/images/hero/hero-1-mobile.jpg",
    imgDesktop: "/images/hero/hero-1-desktop.jpg",
  },
  {
    subtitle: "Pay Your Way",
    title: "Pay with Crypto & Save 15%",
    body: "Bitcoin, USDT & more — get 15% off at checkout.",
    cta: "Shop E-Liquids",
    to: "/products/e-liquids",
    img: "/images/hero/hero-2-mobile.jpg",
    imgDesktop: "/images/hero/hero-2-desktop.jpg",
  },
  {
    subtitle: "Fast Australian Delivery",
    title: "Your Order, In Minutes",
    body: "Courier delivery 30 min–2 hrs, or Australia Post anywhere.",
    cta: "Shop Pods",
    to: "/products/pods-cartridges",
    img: "/images/hero/hero-3.jpg",
  },
];

const AUTOPLAY_MS = 5000;

export function Hero() {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<number | null>(null);

  const go = useCallback((n: number) => {
    setIdx(((n % SLIDES.length) + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (paused) return;
    timer.current = window.setInterval(() => {
      setIdx((i) => (i + 1) % SLIDES.length);
    }, AUTOPLAY_MS);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [paused]);

  return (
    <section
      className="relative w-full aspect-[4/5] md:aspect-[2.1/1] overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Slides (photo libre de droits + voile sombre, texte par-dessus) — tous en
          absolute, superposés : la section porte le ratio, un seul est visible */}
      {SLIDES.map((slide, i) => (
        <div
          key={i}
          className={`absolute inset-0 bg-[#0b0b0f] transition-opacity duration-700 ${
            i === idx ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden={i !== idx}
        >
          {/* Photo plein écran (slide 1 : image desktop sur tablette/ordi, mobile sinon) */}
          <picture>
            {slide.imgDesktop && (
              <source media="(min-width: 768px)" srcSet={slide.imgDesktop} />
            )}
            <img
              src={slide.img}
              alt=""
              loading={i === 0 ? "eager" : "lazy"}
              {...(i === 0 ? { fetchPriority: "high" } : {})}
              width={1080}
              height={1350}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          </picture>

          {/* Voile sombre pour la lisibilité des textes */}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(105deg, rgba(11,11,15,0.88) 0%, rgba(11,11,15,0.55) 42%, rgba(11,11,15,0.18) 78%, rgba(11,11,15,0.35) 100%)",
            }}
          />
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0"
            style={{
              background: "linear-gradient(to top, rgba(11,11,15,0.55), transparent 40%)",
            }}
          />

          {/* Contenu — aligné gauche, centré verticalement (comme auvaper) */}
          <div className="absolute top-1/2 -translate-y-1/2 left-6 right-6 md:left-[12%] md:right-auto md:w-[70%] md:max-w-[600px] z-[3]">
            <div key={i === idx ? `on-${i}` : `off-${i}`} className={i === idx ? "vl-content-rise" : ""}>
              <p className="vl-hero-subtitle text-[13px] md:text-[15px] text-[#FFC72C] uppercase">
                {slide.subtitle}
              </p>
              <h1 className="vl-hero-title text-[32px] md:text-[40px] text-[#FFFFFF] mt-3 md:mt-4 uppercase">
                {slide.title}
              </h1>
              <div aria-hidden className="w-12 h-[2px] bg-[#FFC72C] mt-4 md:mt-5" />
              <p className="vl-hero-body text-sm md:text-base text-[#B9B7C4] mt-3 md:mt-4 max-w-md">
                {slide.body}
              </p>
              <Link
                to={slide.to}
                className="vl-hero-btn inline-flex items-center justify-center bg-[#FFC72C] text-[#0B0B0F] text-[13px] md:text-sm uppercase tracking-[0.08em] px-8 md:px-10 py-3.5 mt-6 md:mt-8 hover:opacity-90 transition-opacity"
              >
                {slide.cta}
              </Link>
            </div>
          </div>
        </div>
      ))}

      {/* Flèches */}
      <button
        type="button"
        onClick={() => go(idx - 1)}
        aria-label="Previous slide"
        className="absolute top-1/2 -translate-y-1/2 left-3 md:left-5 z-10 h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 border border-white/15 text-white flex items-center justify-center hover:border-[#FFC72C] hover:text-[#FFC72C] transition-colors"
      >
        <ChevronLeft className="h-6 w-6" strokeWidth={1.5} />
      </button>
      <button
        type="button"
        onClick={() => go(idx + 1)}
        aria-label="Next slide"
        className="absolute top-1/2 -translate-y-1/2 right-3 md:right-5 z-10 h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 border border-white/15 text-white flex items-center justify-center hover:border-[#FFC72C] hover:text-[#FFC72C] transition-colors"
      >
        <ChevronRight className="h-6 w-6" strokeWidth={1.5} />
      </button>

      {/* Pastilles */}
      <div className="absolute bottom-4 md:bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            aria-label={`Go to slide ${i + 1}`}
            className={`h-[8px] rounded-full transition-all duration-300 ${
              i === idx ? "w-8 bg-[#FFC72C]" : "w-2 bg-white/35 hover:bg-white/60"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
