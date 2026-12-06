import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { Product } from "@/lib/types";
import { loadTrendingProducts } from "@/lib/data";
import { ProductCard } from "./ProductCard";

/*
 * Section « Trending Products » façon auvaper — transposée de la source (06/12,
 * page /pages/packages, section `featured-collection`) : GRID statique qui affiche
 * les produits directement, 2 colonnes mobile / 5 colonnes desktop
 * (`grid-cols-5-desktop grid-cols-2` chez auvaper), PAS de slider horizontal.
 * En-tête façon `featured-collection__title-group` : titre à gauche + « View all »
 * à droite (flex space-between).
 */

export function TrendingProducts() {
  const [items, setItems] = useState<Product[]>([]);

  useEffect(() => {
    loadTrendingProducts()
      .then((list) => setItems(list))
      .catch(() => setItems([]));
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="space-y-5 md:space-y-7">
      {/* En-tête façon featured-collection__title-group : titre + View all */}
      <div className="flex items-center justify-between gap-4 px-4 md:px-6">
        <h2 className="vl-carousel-head-title text-[#F4F4F5] uppercase">
          Trending Products
        </h2>
        <Link
          to="/products/e-cigarettes"
          className="shrink-0 text-[12px] md:text-[14px] font-semibold uppercase tracking-[0.12em] text-[#FFC72C] hover:opacity-80 transition-opacity"
        >
          View all
        </Link>
      </div>

      {/* Grille statique 2 colonnes mobile / 5 colonnes desktop, façon auvaper */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-5">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
