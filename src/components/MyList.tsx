import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Minus, Plus, Send, Trash2 } from "lucide-react";
import { findProduct, formatPrice, onImageError, productCard } from "@/lib/data";
import { useMyList } from "@/lib/storage";
import type { ListItem, Product } from "@/lib/types";
import { cleanFlavorName } from "@/lib/flavor";
import { buildTelegramMessage, buildTelegramUrl, buildOrderLines } from "@/lib/telegram";
import { formatPackPrice, nextPackSize, packPrice, previousPackSize, normalizePackSize } from "@/lib/pricing";

export function MyList() {
  const { items, setQuantity, remove } = useMyList();
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;
    const ids = [
      ...new Set(
        items.flatMap((i) => [i.productId, ...(i.flavors ?? [])]),
      ),
    ];
    Promise.all(ids.map((id) => findProduct(id))).then((list) => {
      if (!cancelled) setProducts(list.filter((p): p is Product => p !== null));
    });
    return () => { cancelled = true; };
  }, [items]);

  const lines = items
    .map((i) => ({ item: i, product: products.find((p) => p.id === i.productId) }))
    .filter((l) => l.product) as { item: ListItem; product: Product }[];

  const orderLines = buildOrderLines(items, products);
  const url = buildTelegramUrl(buildTelegramMessage(orderLines));

  return (
    <div className="pb-10 lg:max-w-5xl lg:mx-auto">
      {/* ── Titre + Continue shopping (façon auvaper) ── */}
      <div className="px-4 lg:px-6 pt-6 md:pt-10 pb-6 flex items-center justify-between gap-4 border-b border-[#26262E]">
        <h1 className="font-title text-[26px] md:text-[32px] font-bold uppercase text-[#F4F4F5]">
          Shopping Cart
        </h1>
        <Link
          to="/"
          className="text-[13px] md:text-[14px] text-[#9CA3AF] underline underline-offset-4 hover:text-[#FFC72C]"
        >
          Continue shopping
        </Link>
      </div>

      {items.length === 0 || lines.length === 0 ? (
        /* ── Panier vide (façon auvaper) ── */
        <div className="px-4 py-16 text-center space-y-5">
          <p className="text-[15px] text-[#9CA3AF]">
            Your cart is currently empty.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center bg-[#FFC72C] text-[#0B0B0F] rounded-none px-6 py-3.5 text-[14px] font-bold"
          >
            Continue shopping
          </Link>
        </div>
      ) : (
        <div className="px-4 lg:px-6">
          {/* ── Header colonnes (desktop) ── */}
          <div className="hidden md:flex items-center pb-3 text-[13px] md:text-[15px] text-[#71717A]">
            <span className="flex-grow">All Products</span>
            <span className="min-w-[200px] w-[20%] shrink-0">Quantity</span>
            <span className="min-w-[140px] w-[16%] shrink-0 text-right">Total</span>
          </div>

          {/* ── Lignes produits (façon auvaper) ── */}
          <div className="border-t border-[#26262E]">
            {lines.map(({ item, product }) => {
              const packTotal = packPrice(product.price_aud, item.quantity);
              const originalTotal =
                product.price_aud != null && item.quantity > 1 && packTotal != null
                  ? product.price_aud * item.quantity
                  : null;
              return (
                <div
                  key={product.id + (item.flavors ? ":" + item.flavors.join(",") : "")}
                  className="py-5 md:py-6 border-b border-[#26262E]"
                >
                  {/* desktop & mobile : image + détails à gauche / qty / total */}
                  <div className="grid grid-cols-1 gap-y-4 md:grid-cols-[1fr_auto_auto] md:gap-x-6">
                    {/* ── Détails + image ── */}
                    <div className="flex items-start gap-4 md:gap-7">
                      <Link
                        to="/product/$id"
                        params={{ id: product.id }}
                        className="shrink-0 w-[90px] md:w-[140px] flex"
                      >
                        <img
                          src={productCard(product)}
                          alt={product.name}
                          loading="lazy"
                          onError={onImageError}
                          className="w-full h-auto object-contain max-h-[160px]"
                        />
                      </Link>
                      <div className="min-w-0">
                        <Link
                          to="/product/$id"
                          params={{ id: product.id }}
                          className="block"
                        >
                          {product.brand && (
                            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFC72C]">
                              {product.brand}
                            </span>
                          )}
                          {product.series && (
                            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFC72C]">
                              {product.series}
                            </span>
                          )}
                          <span className="text-[15px] md:text-[17px] font-bold leading-snug text-[#F4F4F5] line-clamp-2 mt-0.5">
                            {product.name}
                          </span>
                        </Link>

                        {/* Pack mélangé : liste des saveurs choisies */}
                        {item.flavors && item.flavors.length > 1 && (
                          <p className="text-[12px] text-[#71717A] mt-1">
                            Flavors:{" "}
                            {item.flavors
                              .map((fid) => {
                                const f = products.find((p) => p.id === fid);
                                return f ? cleanFlavorName(f.name, f.brand, f.series) : "";
                              })
                              .filter(Boolean)
                              .join(" + ")}
                          </p>
                        )}

                        {(() => {
                          const UNITS = /(\d+)\s*(puffs|ml|mg|mah|mm|g|w|v|hz|nm|rpm|ohm|Ω|%|µg|µl)/i;
                          const specLine = Object.values(product.specs)
                            .filter((v) => UNITS.test(String(v)))
                            .slice(0, 2)
                            .join(", ");
                          return specLine ? (
                            <p className="text-[12px] text-[#71717A] mt-1">{specLine}</p>
                          ) : null;
                        })()}

                        <p className="mt-1 text-[12px] font-bold text-[#D4AF37]">
                          Pack of {normalizePackSize(item.quantity)}
                        </p>
                      </div>
                    </div>

                    {/* ── Quantité (stepper −/+ + supprimer) ── */}
                    <div className="flex items-center gap-3 md:min-w-[200px]">
                      <div className="inline-flex items-center border border-[#3A3A44] bg-[#14141A]">
                        <button
                          type="button"
                          onClick={() => setQuantity(product.id, previousPackSize(item.quantity), item.flavors)}
                          aria-label="Decrease"
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#2A2A33] transition-colors"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-10 h-9 flex items-center justify-center text-[14px] font-semibold border-x border-[#3A3A44] text-[#F4F4F5]">
                          {normalizePackSize(item.quantity)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity(product.id, nextPackSize(item.quantity), item.flavors)}
                          aria-label="Increase"
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#2A2A33] transition-colors"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => remove(product.id, item.flavors)}
                        aria-label="Remove"
                        className="h-9 flex items-center justify-center text-[#9CA3AF] hover:text-[#FFC72C] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>

                    {/* ── Total (colonne droite) ── */}
                    <div className="md:min-w-[140px] md:text-right flex items-center gap-2">
                      {originalTotal != null && packTotal != null && packTotal < originalTotal && (
                        <span className="text-[13px] text-[#71717A] line-through">
                          {formatPrice(originalTotal)}
                        </span>
                      )}
                      <span className="text-[17px] md:text-[19px] font-bold text-[#F4F4F5]">
                        {item.quantity === 1 || packTotal == null
                          ? formatPrice(product.price_aud)
                          : formatPackPrice(packTotal)}
                      </span>
                      <span className="text-[11px] font-semibold text-[#71717A]">AUD</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Footer checkout (façon auvaper, container à droite) ── */}
          <div className="mt-8 flex justify-end">
            <div className="w-full md:w-[400px]">
              <div className="flex items-center justify-between py-3 border-y border-[#26262E]">
                <em className="not-italic text-[15px] font-bold text-[#F4F4F5]">Total</em>
                <span className="text-[17px] font-bold text-[#FFC72C]">
                  {orderLines.length
                    ? formatPrice(orderLines.reduce((s, l) => s + (packPrice(l.product.price_aud, l.quantity) ?? 0), 0))
                    : formatPrice(0)}
                  <span className="ml-1.5 text-[12px] font-semibold text-[#9CA3AF]">AUD</span>
                </span>
              </div>

              <div className="mt-4 space-y-2">
                <Link
                  to="/order-summary"
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#FFC72C] text-[#0B0B0F] rounded-none py-4 text-[15px] font-bold hover:opacity-90 transition-opacity"
                >
                  <Send className="h-4 w-4" strokeWidth={2} />
                  Checkout
                </Link>
                <p className="text-center text-[12px] text-[#71717A]">
                  Tax included and shipping calculated at checkout.
                </p>
              </div>

              <div className="mt-4 space-y-1.5 text-[12px] md:text-[13px] text-[#D4AF37]">
                <p className="font-semibold">
                  🛵 Hand-delivered by local courier, usually 30 min–2hrs — or via Australia Post.
                </p>
                <p className="font-semibold">
                  Save 15% when you pay with Crypto or a Gift Card.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}