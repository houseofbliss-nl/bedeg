import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bitcoin, Gift, Info, Landmark, Mail, MapPin, Minus, Plus, Send, ShieldAlert, Tag, Trash2, Wallet } from "lucide-react";
import { findProduct, formatPrice, onImageError, productCard } from "@/lib/data";
import { useMyList } from "@/lib/storage";
import type { ListItem, Product } from "@/lib/types";
import { cleanFlavorName } from "@/lib/flavor";
import { buildTelegramMessage, buildTelegramUrl, buildOrderLines } from "@/lib/telegram";
import { formatPackPrice, nextPackSize, packPrice, previousPackSize, normalizePackSize } from "@/lib/pricing";

export function MyList() {
  const { items, setQuantity, remove } = useMyList();
  const [products, setProducts] = useState<Product[]>([]);
  // Adresse + email saisis sur le panier : persistés et inclus dans le
  // message Telegram envoyé directement au clic sur Checkout (plus de page
  // /order-summary intermédiaire).
  const [deliveryAddress, setDeliveryAddress] = useState(() => {
    try {
      return window.localStorage.getItem("vape:delivery-address") ?? "";
    } catch {
      return "";
    }
  });
  const [customerEmail, setCustomerEmail] = useState(() => {
    try {
      return window.localStorage.getItem("vape:contact-email") ?? "";
    } catch {
      return "";
    }
  });
  const [deliveryMethod, setDeliveryMethod] = useState<"courier" | "australia_post">("courier");

  const persist = (key: string, value: string) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // localStorage indisponible : on ne fait pas planter le site.
    }
  };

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

  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const orderLines = buildOrderLines(items, products);
  const summaryTotal = orderLines.reduce(
    (s, l) => s + (packPrice(l.product.price_aud, l.quantity) ?? 0),
    0,
  );
  const message = buildTelegramMessage(orderLines, deliveryAddress, deliveryMethod, customerEmail);
  const telegramUrl = buildTelegramUrl(message);
  const minReached = summaryTotal >= 100;
  const missingAmount = Math.max(0, 100 - summaryTotal);
  const handleTelegramClick = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Order copied — paste it if it doesn't appear automatically.");
    } catch {
      // Clipboard peut être indisponible ; le lien Telegram s'ouvre quand même.
    }
  };

  return (
    <div className="pb-10 lg:max-w-5xl lg:mx-auto">
      {/* ── Titre + Continue shopping (façon auvaper) ── */}
      <div className="px-4 lg:px-6 pt-6 md:pt-10 pb-6 flex items-center justify-between gap-4 border-b border-[#26262E]">
        <div>
          <h1 className="font-title text-[26px] md:text-[32px] font-bold uppercase text-[#F4F4F5]">
            Shopping Cart
          </h1>
          <p className="mt-1 text-[14px] md:text-[16px] text-[#9CA3AF]">
            {itemCount} {itemCount === 1 ? "item" : "items"} in your cart
          </p>
        </div>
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
              {/* Bloc « Save 15% » */}
              <div className="flex items-center gap-3 md:gap-4 border border-[#F5B800]/40 rounded-[14px] px-4 py-3.5 bg-[#14141A]">
                <Tag className="h-5 w-5 text-[#FFC72C] shrink-0" strokeWidth={2} />
                <div className="min-w-0 flex-1">
                  <em className="not-italic block text-[20px] md:text-[22px] font-bold text-[#FFC72C] leading-tight">
                    Save 15%
                  </em>
                  <span className="text-[13px] md:text-[14px] text-[#F4F4F5] leading-snug">
                    when you pay with Crypto or a Gift Card.
                  </span>
                </div>
                <div className="hidden md:block h-10 w-px bg-[#F5B800]/40 shrink-0" aria-hidden />
                <div className="flex items-center justify-end gap-2 shrink-0 flex-wrap">
                  <span className="w-9 h-9 flex items-center justify-center rounded-full bg-[#E87B1A] text-[#0B0B0F]" aria-label="Bitcoin">
                    <span className="font-bold text-[17px] leading-none">₿</span>
                  </span>
                  <span className="w-9 h-9 flex items-center justify-center rounded-full bg-[#8E8E97] text-[#0B0B0F]" aria-label="Ethereum">
                    <span className="font-bold text-[15px] leading-none">◆</span>
                  </span>
                  <span className="w-9 h-9 flex items-center justify-center rounded-full bg-[#26A17B] text-[#0B0B0F]" aria-label="Tether">
                    <span className="font-bold text-[15px] leading-none">₮</span>
                  </span>
                  <span className="w-9 h-9 flex items-center justify-center rounded-full bg-[#FFC72C] text-[#0B0B0F]" aria-label="Gift card">
                    <Gift className="h-4 w-4" strokeWidth={2} />
                  </span>
                </div>
              </div>

              {/* ── PayID / Bank Transfer ── */}
              <div className="mt-4 flex items-center gap-3 md:gap-4 border border-[#3A3A44] rounded-[14px] px-4 py-3.5 bg-[#14141A]">
                <Landmark className="h-5 w-5 text-[#D4AF37] shrink-0" strokeWidth={2} />
                <div className="min-w-0 flex-1">
                  <em className="not-italic block text-[20px] md:text-[22px] font-bold text-[#F4F4F5] leading-tight">
                    PayID / Bank Transfer
                  </em>
                  <span className="text-[13px] md:text-[14px] text-[#9CA3AF] leading-snug">
                    Pay at the standard order total — no discount.
                  </span>
                </div>
                <div className="hidden md:block h-10 w-px bg-[#3A3A44] shrink-0" aria-hidden />
                <div className="flex items-center justify-end gap-2 shrink-0 flex-wrap">
                  <span className="w-9 h-9 flex items-center justify-center rounded-full bg-[#6710C3] text-white" aria-label="PayID">
                    <Wallet className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                  <span className="w-9 h-9 flex items-center justify-center rounded-full bg-[#1E5EFF] text-white" aria-label="Bank Transfer">
                    <Landmark className="h-4 w-4" strokeWidth={1.75} />
                  </span>
                </div>
              </div>

              {/* ── Récapitulatif (Subtotal / Shipping / Total) ── */}
              <div className="mt-4 border border-[#26262E] rounded-[14px] px-4 py-4 space-y-3 bg-[#14141A]">
                <div className="flex items-center justify-between text-[15px] md:text-[16px] text-[#F4F4F5]">
                  <span>
                    Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
                  </span>
                  <span className="font-semibold">{formatPrice(summaryTotal)}</span>
                </div>

                <div className="flex items-center justify-between text-[13px] md:text-[14px]">
                  <span className="flex items-center gap-1.5 text-[#F4F4F5]">
                    Shipping
                    <span className="relative group inline-flex items-center">
                      <Info className="h-3.5 w-3.5 text-[#71717A] cursor-help" strokeWidth={2} />
                      <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 hidden group-hover:block whitespace-nowrap bg-[#1C1C24] border border-[#26262E] rounded px-2.5 py-1 text-[11px] text-[#E8E8EE]">
                        Calculated at checkout
                      </span>
                    </span>
                  </span>
                  <span className="text-[#9CA3AF]">Calculated at checkout</span>
                </div>

                <div className="border-t border-[#26262E] pt-3 flex items-center justify-between">
                  <span className="text-[19px] md:text-[20px] font-bold text-[#F4F4F5]">Total</span>
                  <span className="text-[20px] md:text-[22px] font-bold text-[#FFC72C]">
                    {formatPrice(summaryTotal)}
                    <span className="ml-1.5 text-[13px] md:text-[14px] font-semibold text-[#F4F4F5]">AUD</span>
                  </span>
                </div>
              </div>

              {/* ── Payment requirement (restauré depuis le checkout) ── */}
              <div className="mt-4 bg-[#1C1C24] rounded-[14px] px-4 py-4">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="h-5 w-5 text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <em className="not-italic font-extrabold text-[#D4AF37] text-[15px] leading-tight block">
                      Payment is required before delivery.
                    </em>
                    <span className="text-[12px] md:text-[13px] text-[#9CA3AF] mt-1 leading-snug block">
                      Your order will be processed after payment confirmation.
                    </span>
                    <span className="text-[12px] md:text-[13px] text-[#D4AF37] mt-1 leading-snug font-semibold block">
                      Save 15% when you pay with Crypto or a Gift Card.
                    </span>
                  </div>
                </div>
              </div>

              {/* ── Delivery address ── */}
              <div className="mt-4 bg-[#1C1C24] rounded-[14px] px-4 py-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="shrink-0 h-8 w-8 rounded-full bg-[#2A2A33] flex items-center justify-center">
                    <MapPin className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.75} />
                  </div>
                  <p className="text-[14px] font-extrabold text-[#F4F4F5]">
                    Enter your delivery address
                  </p>
                </div>
                <textarea
                  value={deliveryAddress}
                  onChange={(e) => {
                    setDeliveryAddress(e.target.value);
                    persist("vape:delivery-address", e.target.value);
                  }}
                  placeholder="Street, City, State, Postcode"
                  rows={2}
                  className="w-full text-[13px] border border-[#3A3A44] bg-[#14141A] rounded-lg px-3 py-2 text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FFC72C] resize-none"
                />
              </div>

              {/* ── Email ── */}
              <div className="mt-4 bg-[#1C1C24] rounded-[14px] px-4 py-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="shrink-0 h-8 w-8 rounded-full bg-[#2A2A33] flex items-center justify-center">
                    <Mail className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.75} />
                  </div>
                  <p className="text-[14px] font-extrabold text-[#F4F4F5]">
                    Enter your email
                  </p>
                </div>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => {
                    setCustomerEmail(e.target.value);
                    persist("vape:contact-email", e.target.value);
                  }}
                  placeholder="you@example.com"
                  className="w-full text-[13px] border border-[#3A3A44] bg-[#14141A] rounded-lg px-3 py-2 text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FFC72C]"
                />
              </div>

              {/* ── Delivery method (choix conservé, l'envoi va DIRECTEMENT sur Telegram) ── */}
              <div className="mt-4 bg-[#1C1C24] rounded-[14px] px-4 py-4 space-y-2">
                <p className="text-[13px] font-extrabold text-[#F4F4F5]">Choose delivery method</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("courier")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[12px] md:text-[13px] font-bold border-2 transition-colors ${
                      deliveryMethod === "courier"
                        ? "bg-[#26200C] border-[#FFC72C] text-[#FFC72C]"
                        : "bg-[#14141A] border-[#3A3A44] text-[#9CA3AF]"
                    }`}
                  >
                    🛵 Local Courier
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryMethod("australia_post")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[12px] md:text-[13px] font-bold border-2 transition-colors ${
                      deliveryMethod === "australia_post"
                        ? "bg-[#26200C] border-[#FFC72C] text-[#FFC72C]"
                        : "bg-[#14141A] border-[#3A3A44] text-[#9CA3AF]"
                    }`}
                  >
                    📮 Australia Post
                  </button>
                </div>
              </div>

              {/* ── CTA Checkout → Telegram (directement) ── */}
              {minReached ? (
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleTelegramClick}
                  className="mt-4 w-full inline-flex items-center justify-center gap-2 bg-[#FFC72C] text-[#0B0B0F] rounded-none py-4 text-[15px] font-bold hover:opacity-90 transition-opacity"
                >
                  <Send className="h-4 w-4" strokeWidth={2} />
                  Checkout on Telegram
                </a>
              ) : (
                <div className="mt-4 w-full">
                  <button
                    type="button"
                    disabled
                    className="w-full inline-flex items-center justify-center gap-2 bg-[#E5E5E5] text-[#71717A] rounded-none py-4 text-[15px] font-bold cursor-not-allowed"
                  >
                    <Send className="h-4 w-4" strokeWidth={2} />
                    Checkout
                  </button>
                  <p className="text-center text-[12px] text-[#E53E3E] mt-2 font-medium">
                    Minimum order not reached. Add A${missingAmount.toFixed(2)} more to place your order.
                  </p>
                </div>
              )}
              <p className="text-center text-[12px] text-[#71717A] mt-2">
                Tax included. Your order is sent to us on Telegram.
              </p>

              <div className="mt-4 text-[12px] md:text-[13px] font-semibold text-[#D4AF37]">
                <p>
                  🛵 Hand-delivered by local courier, usually 30 min–2hrs — or via Australia Post.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}