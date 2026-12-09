import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Send, ShieldAlert, Wallet, Landmark, Lock, Timer, Zap, Truck, MapPin, Bitcoin, Gift } from "lucide-react";
import { findProduct, formatPrice, onImageError, productCard } from "@/lib/data";
import { useMyList } from "@/lib/storage";
import type { Product } from "@/lib/types";
import { cleanFlavorName } from "@/lib/flavor";
import { toast } from "sonner";
import {
  buildOrderLines,
  buildTelegramMessage,
  buildTelegramUrl,
  discountedOrdersTotal,
  lineTotal,
  ordersTotal,
} from "@/lib/telegram";
import { formatPackPrice } from "@/lib/pricing";

export function OrderSummary() {
  const { items } = useMyList();
  const [products, setProducts] = useState<Product[]>([]);
  const [deliveryAddress, setDeliveryAddress] = useState(() => {
    // Pré-rempli depuis le panier (/my-list) où l'adresse a pu être saisie.
    try {
      return window.localStorage.getItem("vape:delivery-address") ?? "";
    } catch {
      return "";
    }
  });
  const [deliveryMethod, setDeliveryMethod] = useState<"courier" | "australia_post">("courier");
  // Email saisi sur le panier /my-list, transmis au magasin via Telegram.
  const customerEmail = (() => {
    try {
      return window.localStorage.getItem("vape:contact-email") ?? "";
    } catch {
      return "";
    }
  })();

  useEffect(() => {
    let cancelled = false;
    const ids = [
      ...new Set(items.flatMap((i) => [i.productId, ...(i.flavors ?? [])])),
    ];
    Promise.all(ids.map((id) => findProduct(id))).then((list) => {
      if (!cancelled) setProducts(list.filter((p): p is Product => p !== null));
    });
    return () => { cancelled = true; };
  }, [items]);

  const lines = buildOrderLines(items, products);
  const message = buildTelegramMessage(lines, deliveryAddress, deliveryMethod, customerEmail);
  const url = buildTelegramUrl(message);

  const handleTelegramClick = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast.success("Order copied — paste it if it doesn't appear automatically.");
    } catch {
      // Clipboard may be unavailable; Telegram link still opens normally.
    }
  };

  if (lines.length === 0) {
    return (
      <div className="px-4 py-16 text-center space-y-4">
        <p className="text-[#9CA3AF]">Nothing to order yet.</p>
        <Link
          to="/"
          className="inline-flex items-center justify-center bg-[#FFC72C] text-[#0B0B0F] rounded-none px-5 py-3 font-semibold"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 pb-6">

      {/* ── Your Products ── */}
      <div className="bg-[#14141A] border border-[#26262E] p-4">
        <div className="flex items-baseline gap-2 mb-3">
          <h2 className="font-bold text-[#F4F4F5] text-[15px]">Your Products</h2>
          <span className="text-xs text-[#71717A]">({lines.length} {lines.length === 1 ? "item" : "items"})</span>
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 text-[11px] text-[#71717A] uppercase tracking-wide pb-2 border-b border-[#26262E]">
          <span>Product</span>
          <span className="text-right">Price</span>
          <span className="text-center">Qty</span>
          <span className="text-right">Total</span>
        </div>

        <ul>
          {lines.map((l, i) => {
            return (
              <li
                key={l.product.id + (l.flavors ? ":" + l.flavors.map((f) => f.id).join(",") : "")}
                className={`grid grid-cols-[1fr_auto_auto_auto] gap-x-4 items-center py-3 ${
                  i < lines.length - 1 ? "border-b border-[#26262E]" : ""
                }`}
              >
                {/* Product info */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-[52px] h-[52px] lg:w-[70px] lg:h-[70px] shrink-0">
                    <img
                      src={productCard(l.product)}
                      alt={l.product.name}
                      onError={onImageError}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <p className="text-[14px] lg:text-[16px] font-semibold text-[#F4F4F5] leading-tight line-clamp-2 min-w-0">
                    {l.product.name}
                  </p>
                  {l.flavors && l.flavors.length > 1 && (
                    <p className="text-[11px] lg:text-[12px] text-[#71717A] leading-snug min-w-0">
                      Flavors: {l.flavors.map((f) => cleanFlavorName(f.name, f.brand, f.series)).join(" + ")}
                    </p>
                  )}
                </div>

                {/* Price */}
                <span className="text-right text-[13px] lg:text-[15px] text-[#9CA3AF] whitespace-nowrap">
                  {formatPrice(l.product.price_aud)}
                </span>

                {/* Qty */}
                <span className="text-center text-[13px] lg:text-[15px] text-[#9CA3AF] whitespace-nowrap">
                  Pack {l.quantity}
                </span>

                {/* Line total */}
                <span className="text-right text-[14px] lg:text-[15px] font-bold text-[#F4F4F5] whitespace-nowrap">
                  {l.quantity === 1 ? formatPrice(lineTotal(l)) : formatPackPrice(lineTotal(l))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* ── Estimated Total ── */}
      <div className="bg-[#14141A] border border-[#26262E] p-4 flex items-center justify-between">
        <div>
          <p className="font-bold text-[#F4F4F5] text-[15px]">PayID / Bank Transfer Total</p>
          <p className="text-xs text-[#9CA3AF] mt-0.5">Standard order total</p>
        </div>
        <p className="text-[26px] font-extrabold text-[#F4F4F5] leading-none">
          {formatPrice(ordersTotal(lines))}
          <span className="ml-1.5 text-[14px] font-bold text-[#9CA3AF]">AUD</span>
        </p>
      </div>
      <p className="text-[12px] text-[#D4AF37] mt-1 text-center lg:text-left">
        Crypto / Gift Card total (15% off): {formatPrice(discountedOrdersTotal(lines))} AUD
      </p>
      <p className="text-[12px] text-[#F4F4F5] text-center lg:text-left">
        Minimum order: A$100.00
      </p>

      {/* ── Payment notice ── */}
      <div className="bg-[#1C1C24] p-5 md:p-7 lg:p-8 space-y-5 md:space-y-6">
        {/* Header */}
        <div className="flex items-start gap-3 md:gap-4 lg:gap-5">
          <ShieldAlert className="h-6 w-6 md:h-8 md:w-8 lg:h-9 lg:w-9 text-[#D4AF37] shrink-0 mt-0.5" />
          <div>
            <p className="font-extrabold text-[#D4AF37] text-[17px] md:text-[20px] lg:text-[22px] leading-tight">
              Payment is required before delivery.
            </p>
            <p className="text-[13px] md:text-[15px] lg:text-[16px] text-[#9CA3AF] mt-1.5 leading-snug">
              Your order will be processed after payment confirmation.
            </p>
            <p className="text-[13px] md:text-[15px] lg:text-[16px] text-[#D4AF37] mt-1.5 leading-snug font-semibold">
              Save 15% when you pay with Crypto or a Gift Card.
            </p>
          </div>
        </div>

        {/* ── Delivery Method selector ── */}
        <div className="space-y-2">
          <p className="text-[13px] md:text-[15px] font-extrabold text-[#F4F4F5]">Choose delivery method</p>
          {/* Option 1 — Local Courier */}
          <button
            type="button"
            onClick={() => setDeliveryMethod("courier")}
            className={`w-full text-left rounded-xl px-4 py-3.5 md:px-5 md:py-4 flex items-center gap-3 border-2 transition-colors ${
              deliveryMethod === "courier" ? "bg-[#26200C] border-[#FFC72C]" : "bg-[#1C1C24] border-[#3A3A44]"
            }`}
          >
            <div className={`shrink-0 h-10 w-10 rounded-full flex items-center justify-center ${
              deliveryMethod === "courier" ? "bg-[#FFC72C]" : "bg-[#2A2A33]"
            }`}>
              <Zap className={`h-5 w-5 ${deliveryMethod === "courier" ? "text-[#0B0B0F]" : "text-[#D4AF37]"}`}
                fill={deliveryMethod === "courier" ? "#0B0B0F" : "#D4AF37"} strokeWidth={0} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] md:text-[15px] font-bold text-[#F4F4F5]">🛵 Local Courier</p>
              <p className="text-[11px] md:text-[13px] text-[#9CA3AF]">Usually 30 min–2hrs, depending on your location</p>
            </div>
            <div className={`shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors ${
              deliveryMethod === "courier" ? "border-[#FFC72C] bg-[#14141A]" : "border-[#3A3A44] bg-[#14141A]"
            }`}>
              {deliveryMethod === "courier" && <div className="h-2.5 w-2.5 rounded-full bg-[#FFC72C]" />}
            </div>
          </button>
          {/* Option 2 — Australia Post */}
          <button
            type="button"
            onClick={() => setDeliveryMethod("australia_post")}
            className={`w-full text-left rounded-xl px-4 py-3.5 md:px-5 md:py-4 flex items-center gap-3 border-2 transition-colors ${
              deliveryMethod === "australia_post" ? "bg-[#26200C] border-[#FFC72C]" : "bg-[#1C1C24] border-[#3A3A44]"
            }`}
          >
            <div className={`shrink-0 h-10 w-10 rounded-full flex items-center justify-center ${
              deliveryMethod === "australia_post" ? "bg-[#FFC72C]" : "bg-[#2A2A33]"
            }`}>
              <Truck className={`h-5 w-5 ${deliveryMethod === "australia_post" ? "text-[#0B0B0F]" : "text-[#D4AF37]"}`}
                strokeWidth={1.75} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[13px] md:text-[15px] font-bold text-[#F4F4F5]">📮 Australia Post</p>
              <p className="text-[11px] md:text-[13px] text-[#9CA3AF]">1–3 business days, depending on your location</p>
            </div>
            <div className={`shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors ${
              deliveryMethod === "australia_post" ? "border-[#FFC72C] bg-[#14141A]" : "border-[#3A3A44] bg-[#14141A]"
            }`}>
              {deliveryMethod === "australia_post" && <div className="h-2.5 w-2.5 rounded-full bg-[#FFC72C]" />}
            </div>
          </button>
        </div>

        {/* ── Delivery address ── */}
        <div className="bg-[#1C1C24] border border-[#3A3A44] rounded-xl px-4 py-3.5 md:px-6 md:py-5 space-y-2">
          <div className="flex items-center gap-3">
            <div className="shrink-0 h-10 w-10 rounded-full bg-[#2A2A33] flex items-center justify-center">
              <MapPin className="h-5 w-5 text-[#D4AF37]" strokeWidth={1.75} />
            </div>
            <p className="text-[14px] md:text-[16px] font-extrabold text-[#F4F4F5]">
              Enter your delivery address
            </p>
          </div>
          <textarea
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Street, City, State, Postcode"
            rows={2}
            className="w-full text-[13px] md:text-[14px] border border-[#3A3A44] bg-[#14141A] rounded-lg px-3 py-2 text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FFC72C] resize-none"
          />
        </div>

        {/* Divider */}
        <div className="border-t border-[#3A3A44]" />

        {/* ── Processed immediately ── */}
        <div className="flex items-start gap-3 md:gap-4">
          <div className="shrink-0 h-10 w-10 md:h-12 md:w-12 rounded-full bg-[#2A2A33] flex items-center justify-center">
            <Zap className="h-5 w-5 md:h-6 md:w-6 text-[#D4AF37]" fill="#FFC72C" strokeWidth={0} />
          </div>
          <p className="text-[13px] md:text-[15px] text-[#B9B9C2] leading-snug mt-2">
            Your order will be <span className="font-bold text-[#D4AF37]">processed immediately</span> after payment confirmation.
          </p>
        </div>

        {/* Methods */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 lg:gap-8">
          <div className="flex items-center gap-1.5 md:gap-4">
            <div className="h-9 w-9 md:h-16 md:w-16 lg:h-[72px] lg:w-[72px] rounded-full bg-[#2A2A33] flex items-center justify-center text-[#D4AF37] shrink-0">
              <Wallet className="h-4 w-4 md:h-8 md:w-8 lg:h-9 lg:w-9" />
            </div>
            <div>
              <p className="text-[12px] md:text-[17px] lg:text-[19px] font-bold text-[#F4F4F5]">PayID</p>
              <p className="text-[10px] md:text-[13px] lg:text-[14px] text-[#9CA3AF]">Accepted</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 md:gap-4">
            <div className="h-9 w-9 md:h-16 md:w-16 lg:h-[72px] lg:w-[72px] rounded-full bg-[#2A2A33] flex items-center justify-center text-[#D4AF37] shrink-0">
              <Landmark className="h-4 w-4 md:h-8 md:w-8 lg:h-9 lg:w-9" />
            </div>
            <div>
              <p className="text-[12px] md:text-[17px] lg:text-[19px] font-bold text-[#F4F4F5]">Bank Transfer</p>
              <p className="text-[10px] md:text-[13px] lg:text-[14px] text-[#9CA3AF]">Accepted</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 md:gap-4">
            <div className="h-9 w-9 md:h-16 md:w-16 lg:h-[72px] lg:w-[72px] rounded-full bg-[#2A2A33] flex items-center justify-center text-[#D4AF37] shrink-0">
              <Bitcoin className="h-4 w-4 md:h-8 md:w-8 lg:h-9 lg:w-9" />
            </div>
            <div>
              <p className="text-[12px] md:text-[17px] lg:text-[19px] font-bold text-[#F4F4F5]">Crypto</p>
              <p className="text-[10px] md:text-[13px] lg:text-[14px] text-[#9CA3AF]">Accepted</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 md:gap-4">
            <div className="h-9 w-9 md:h-16 md:w-16 lg:h-[72px] lg:w-[72px] rounded-full bg-[#2A2A33] flex items-center justify-center text-[#D4AF37] shrink-0">
              <Gift className="h-4 w-4 md:h-8 md:w-8 lg:h-9 lg:w-9" />
            </div>
            <div>
              <p className="text-[12px] md:text-[17px] lg:text-[19px] font-bold text-[#F4F4F5]">Gift Card</p>
              <p className="text-[10px] md:text-[13px] lg:text-[14px] text-[#9CA3AF]">Accepted</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Telegram CTA ── */}
      {ordersTotal(lines) >= 100 ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleTelegramClick}
          className="flex items-center justify-center gap-2 w-full bg-[#FFC72C] text-[#0B0B0F] py-4 text-[15px] font-semibold hover:bg-[#E0B01F] transition-colors"
        >
          <Send className="h-4 w-4" />
          Proceed to Checkout
        </a>
      ) : (
        <div className="w-full">
          <button
            disabled
            className="flex items-center justify-center gap-2 w-full bg-[#E5E5E5] text-[#71717A] py-4 text-[15px] font-semibold cursor-not-allowed"
          >
            <Send className="h-4 w-4" />
            Proceed to Checkout
          </button>
          <p className="text-center text-[13px] text-[#E53E3E] mt-2 font-medium">
            Minimum order not reached. Add A${(100 - ordersTotal(lines)).toFixed(2)} more to place your order.
          </p>
        </div>
      )}

      <div className="flex items-center justify-center gap-1.5 text-xs text-[#71717A]">
        <Lock className="h-3 w-3" />
        We'll receive your cart on Telegram and confirm your order.
      </div>
    </div>
  );
}
