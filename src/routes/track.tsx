// Étape 7 — Suivi de commande : /track?order=VL-XXXX → statut actuel.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PackageSearch, Search, ShieldAlert, Truck, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/track")({
  component: TrackPage,
});

interface TrackState {
  ok: boolean;
  id?: string;
  status?: string;
  statusLabel?: string;
  totalAud?: number;
  itemCount?: number;
  deliveryMethod?: string;
  warehouseCity?: string;
  paymentMethod?: string | null;
  createdAt?: string;
  updatedAt?: string;
  error?: string;
}

const STEPS = [
  { key: "pending_payment", label: "Order placed" },
  { key: "paid", label: "Payment received" },
  { key: "at_warehouse", label: "At warehouse" },
  { key: "in_transit", label: "In transit" },
  { key: "delivered", label: "Delivered" },
] as const;

const ORDER = ["pending_payment", "paid", "at_warehouse", "in_transit", "delivered"];

function TrackPage() {
  const [value, setValue] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get("order") ?? "";
    } catch {
      return "";
    }
  });
  const [result, setResult] = useState<TrackState | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (value) void lookup();
  }, []);

  const lookup = async () => {
    const id = value.trim().toUpperCase();
    if (!/^VL-\d+$/i.test(id)) {
      setResult({ ok: false, error: "Enter an order number like VL-0001." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/track", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json()) as TrackState;
      setResult(data);
    } catch {
      setResult({ ok: false, error: "Network error — try again." });
    } finally {
      setLoading(false);
    }
  };

  const doneIdx = result?.status ? ORDER.indexOf(result.status) : -1;
  const cancelled = result?.status === "cancelled" || result?.status === "delivery_failed" || result?.status === "expired";

  return (
    <div className="px-4 lg:px-6 pt-8 md:pt-12 max-w-[640px] mx-auto">
      <div className="flex items-center gap-2 mb-4">
        <PackageSearch className="h-5 w-5 text-[#FFC72C]" strokeWidth={2} />
        <h1 className="font-title text-[24px] md:text-[30px] font-bold uppercase text-[#F4F4F5]">
          Track your order
        </h1>
      </div>
      <p className="text-[#9CA3AF] text-[14px] mb-5">
        Enter your order number (from your confirmation) to see its current status.
      </p>

      <div className="flex items-center gap-2 mb-6">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="VL-0001"
          className="flex-1 rounded-[10px] border border-[#26262E] bg-[#14141A] px-3 py-2.5 text-[#F4F4F5] outline-none focus:border-[#FFC72C]"
        />
        <button
          onClick={() => void lookup()}
          disabled={loading}
          className="h-11 w-11 rounded-[10px] bg-[#FFC72C] text-[#0B0B0F] flex items-center justify-center disabled:opacity-40"
        >
          <Search className="h-4.5 w-4.5" strokeWidth={2} />
        </button>
      </div>

      {result && !result.ok && (
        <div className="rounded-[12px] border border-[#F87171]/40 bg-[#2A1515] px-4 py-3 text-[#F87171] text-[13.5px] flex items-start gap-2">
          <ShieldAlert className="h-4 w-4" strokeWidth={2} />
          {result.error ?? "Order not found."}
        </div>
      )}

      {result?.ok && result.id && (
        <div className="rounded-[14px] border border-[#26262E] bg-[#14141A] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[20px] text-[#FFC72C]">{result.id}</span>
            <span
              className={`text-[12.5px] px-2.5 py-1 rounded-md ${
                cancelled
                  ? "bg-[#F87171]/15 text-[#F87171]"
                  : "bg-[#FFC72C]/15 text-[#FFC72C]"
              }`}
            >
              {result.statusLabel}
            </span>
          </div>

          {!cancelled ? (
            <div className="space-y-2">
              {STEPS.map((s) => {
                const done = doneIdx >= ORDER.indexOf(s.key);
                const active = result.status === s.key;
                return (
                  <div
                    key={s.key}
                    className={`flex items-center gap-3 px-3 py-2 rounded-md ${
                      done
                        ? "bg-[#FFC72C]/10"
                        : "bg-[#1C1C24]"
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-[#FFC72C]" strokeWidth={2.5} />
                    ) : (
                      <span className="h-4 w-4 rounded-full border border-[#26262E]" />
                    )}
                    <span className={`text-[13px] ${done ? "font-semibold text-[#F4F4F5]" : "text-[#9CA3AF]"} ${
                      active ? "text-[#FFC72C]" : ""
                    }`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-[#9CA3AF] text-[13px] flex items-center gap-2">
              <ShieldAlert className="h-4 w-4" strokeWidth={2} />
              This order is {result.statusLabel}.{" "}
              {result.status === "cancelled"
                ? "If this is unexpected, contact us via the chat bubble."
                : "Contact us via the chat bubble for help."}
            </div>
          )}

          <div className="border-t border-[#26262E] pt-3 text-[13px] text-[#9CA3AF] space-y-1">
            <div>
              Total: <b className="text-[#F4F4F5]">${result.totalAud}</b> AUD · {result.itemCount} item(s)
            </div>
            <div>
              Delivery:{" "}
              {result.deliveryMethod === "courier" ? "Local courier" : "Australia Post"}
              {result.warehouseCity ? ` · ${result.warehouseCity}` : ""}
            </div>
            {result.paymentMethod && <div>Payment: {result.paymentMethod}</div>}
            <div className="flex items-center gap-2">
              <Truck className="h-3.5 w-3.5" strokeWidth={2} />
              Placed {new Date(result.createdAt ?? "").toLocaleString()}
            </div>
          </div>
        </div>
      )}

      <p className="mt-8 text-[12.5px] text-[#9CA3AF]">
        Questions about your order? Use the{" "}
        <Link to="/" className="text-[#FFC72C] underline underline-offset-2">
          chat bubble
        </Link>{" "}
        — a real person will help you.
      </p>
    </div>
  );
}