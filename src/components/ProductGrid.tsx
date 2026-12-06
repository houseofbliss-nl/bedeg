import type { Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";

export function ProductGrid({
  products,
  onProductClick,
}: {
  products: Product[];
  onProductClick?: (id: string) => void;
}) {
  if (products.length === 0) {
    return <p className="text-[#9CA3AF] px-4">No products found.</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p) => (
        <ProductCard
          key={p.id}
          product={p}
          onClick={onProductClick ? () => onProductClick(p.id) : undefined}
        />
      ))}
    </div>
  );
}
