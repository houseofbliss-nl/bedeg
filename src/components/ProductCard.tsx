import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import type { Product } from "@/lib/types";
import { compareAtPrice, formatPrice, onImageError, productCard } from "@/lib/data";
import { useMyList } from "@/lib/storage";
import { toast } from "sonner";

/*
 * Carte produit façon auvaper — transposée de la source (06/12, `featured-collection`,
 * `component-card.css` + `component-price.css`) : carte VERTICALE, image CARRÉE 1:1
 * (`.card__inner.ratio` --ratio-percent:100%, --image-fill-type:cover), zoom image
 * scale(1.03) au survol (0.4-0.5s), quick-add rond 32px en haut à droite, contenu
 * sous l'image (`product__title` + `card__content-bottom` prix).
 * Règles appliquées :
 *  - prix barré façon auvaper (`price-item--sale` + `price-item--regular` barré) :
 *    décalage déterministe 5-20$ PAR FAMILLE (marque+série) via compareAtPrice()
 *    — jamais différent entre deux saveurs de la même famille, prix de vente inchangé.
 *  - orange → OR #FFC72C : prix d'accent (le `--color-sale` orange chez auvaper devient
 *    notre or).
 *  - contenu 100 % à nous et véridique.
 */

export function ProductCard({
  product,
  onClick,
}: {
  product: Product;
  onClick?: () => void;
}) {
  const { add } = useMyList();

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    add(product.id, 1);
    toast.success(`${product.name} added to your cart`);
  };

  const comparePrice = compareAtPrice(product);

  return (
    <div className="group relative flex h-full flex-col">
      {/* Image — carré 1:1, zoom au survol (façon card__inner.ratio + media--hover-effect) */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#121116]">
        <Link
          to="/product/$id"
          params={{ id: product.id }}
          onClick={onClick}
          className="block h-full w-full"
          aria-label={product.name}
        >
          <img
            src={productCard(product)}
            alt={product.name}
            loading="lazy"
            onError={onImageError}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        </Link>

        {/* Quick-add rond — façon quick-add__opener (32px, haut-droite, toujours visible) */}
        <button
          type="button"
          onClick={handleAdd}
          aria-label={`Add ${product.name} to your cart`}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F4F5] text-[#0B0B0F] shadow-md transition-colors hover:bg-[#FFC72C]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.2} />
        </button>

        {/* CTA desktop : glisse depuis le bas de l'image au survol — façon card__button */}
        <button
          type="button"
          onClick={handleAdd}
          className="absolute inset-x-3 bottom-3 z-10 hidden translate-y-[150%] bg-[#FFC72C] py-3 text-[13px] font-semibold text-[#0B0B0F] opacity-0 transition-all duration-300 ease-out hover:opacity-90 lg:pointer-events-none lg:block lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:group-hover:pointer-events-auto"
        >
          Add to My Cart
        </button>
      </div>

      {/* Contenu sous l'image — card__content + card__content-bottom */}
      {/* Structure fiée sur 3 lignes pour un alignement parfait en bas de toutes les cartes :
          (1) ligne or (marque + série) — hauteur fixe,
          (2) nom blanc — 2 lignes réservées (line-clamp-2),
          (3) prix — poussé en bas via mt-auto. */}
      <div className="flex flex-1 flex-col pt-4">
        <Link
          to="/product/$id"
          params={{ id: product.id }}
          onClick={onClick}
          className="flex flex-col"
        >
          {/* Ligne or unique : marque [· série] — hauteur fixe, tronquée */}
          <span className="h-[16px] truncate text-[11px] font-bold uppercase leading-[16px] tracking-[0.18em] text-[#FFC72C]">
            {product.brand}
            {product.series ? ` · ${product.series}` : ""}
          </span>

          {/* Nom produit — 2 lignes réservées (product__title / display-2-rows chez auvaper) */}
          <span className="mt-2 min-h-[40px] text-[15px] font-bold leading-[20px] text-[#F4F4F5] line-clamp-2">
            {product.name}
          </span>
        </Link>

        {/* card__content-bottom : prix en bas — sale (or) + regular barré, comme auvaper */}
        <div className="mt-auto flex items-end gap-2 pt-3">
          {comparePrice != null && (
            <span className="text-[14px] font-semibold leading-none text-[#9CA3AF] line-through">
              {formatPrice(comparePrice)}
            </span>
          )}
          <span className="text-[18px] font-bold leading-none text-[#FFC72C]">
            {formatPrice(product.price_aud)}
            {/* AUD déjà inclus par formatPrice — pas de doublon */}
          </span>
        </div>

        {/* CTA mobile : toujours visible sous le contenu (toucher) */}
        <button
          type="button"
          onClick={handleAdd}
          className="mt-4 w-full bg-[#FFC72C] px-4 py-3 text-[13px] font-semibold text-[#0B0B0F] transition-opacity hover:opacity-90 lg:hidden"
        >
          Add to My Cart
        </button>
      </div>
    </div>
  );
}
