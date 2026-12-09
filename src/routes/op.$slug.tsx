// Étape 6 — Page admin secrète /op-<slug> (gestion commandes + conversations).
// Le slug (OP_SLUG) est la seule porte d'entrée : tout autre slug → redirection.
import { createFileRoute, Navigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Archive, Inbox, Reply, Trash2, RefreshCw,
} from "lucide-react";
import {
  OP_SLUG, OP_STATUSES, opStatusLabel,
  getOrders, getConversations, getHistory,
  setOrderStatus, replyTo, purgeConversation,
  type OpOrder, type OpConversation,
} from "@/lib/op";
import { formatPrice } from "@/lib/data";

export const Route = createFileRoute("/op/$slug")({
  component: OpPage,
});

const STATUS_COLORS: Record<string, string> = {
  pending_payment: "bg-[#14B8A6]/15 text-[#2DD4BF]",
  paid: "bg-[#FFC72C]/15 text-[#FFC72C]",
  at_warehouse: "bg-[#38BDF8]/15 text-[#38BDF8]",
  in_transit: "bg-[#86EFAC]/15 text-[#86EFAC]",
  delivered: "bg-[#22C55E]/20 text-[#22C55E]",
  delivery_failed: "bg-[#F87171]/15 text-[#F87171]",
  expired: "bg-[#F87171]/15 text-[#F87171]",
  cancelled: "bg-[#9CA3AF]/15 text-[#9CA3AF]",
};

function OpPage() {
  const { slug } = Route.useParams();
  if (slug !== OP_SLUG) {
    return <Navigate to="/" />;
  }
  return <OpDashboard />;
}

function OpDashboard() {
  const [orders, setOrders] = useState<OpOrder[]>([]);
  const [convs, setConvs] = useState<OpConversation[]>([]);
  const [filter, setFilter] = useState<string>("");
  const [openHistory, setOpenHistory] = useState<Record<string, unknown[]> | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async (silent = false) => {
    try {
      const [o, c] = await Promise.all([getOrders(), getConversations()]);
      setOrders(o);
      setConvs(c);
      setLoading(false);
    } catch {
      if (!silent) toast.error("Could not load admin data.");
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const changeStatus = async (id: string, status: string) => {
    try {
      await setOrderStatus(id, status);
      toast.success(`${id} → ${opStatusLabel(status).label}`);
      void refresh(true);
    } catch {
      toast.error("Status update failed.");
    }
  };

  const doReply = async (c: OpConversation) => {
    try {
      const label = [c.orderNumber, c.email || c.label].filter(Boolean).join(" · ");
      await replyTo(c.clientId, label);
      toast.success("Reply button sent to Telegram — type your answer there.");
    } catch {
      toast.error("Reply failed.");
    }
  };

  const doPurge = async (clientId: string) => {
    try {
      await purgeConversation(clientId);
      toast.success("Conversation purged.");
      void refresh(true);
    } catch {
      toast.error("Purge failed.");
    }
  };

  const doHistory = async (c: OpConversation) => {
    try {
      const h = await getHistory(c.clientId);
      setOpenHistory({ clientId: c.clientId, messages: h.messages });
    } catch {
      toast.error("History unavailable.");
    }
  };

  const sorted = orders.filter((o) => !filter || o.status === filter);
  const counts = OP_STATUSES.reduce<Record<string, number>>((acc, s) => {
    acc[s.key] = orders.filter((o) => o.status === s.key).length;
    return acc;
  }, {});

  return (
    <div className="pb-12 px-4 lg:px-6">
      <div className="flex items-center justify-between pt-6 pb-4 border-b border-[#26262E]">
        <div className="flex items-center gap-2">
          <Link to="/" className="text-[#9CA3AF] underline underline-offset-4 hover:text-[#FFC72C] text-[13px]">
            ← Home
          </Link>
          <h1 className="font-title text-[22px] md:text-[26px] font-bold uppercase text-[#F4F4F5] ml-3">
            Vapor Lane Ops
          </h1>
          <span className="text-[12px] text-[#9CA3AF] ml-3 hidden md:inline">
            {orders.length} orders · {convs.length} conversations
          </span>
        </div>
        <button
          onClick={() => void refresh()}
          className="h-9 px-3 rounded-lg bg-[#1C1C24] text-[#9CA3AF] hover:text-[#FFC72C] flex items-center gap-2 text-[12px]"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} /> Refresh
        </button>
      </div>

      {loading ? (
        <p className="mt-6 text-[#9CA3AF]">Loading…</p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          {/* ── Colonne commandes ── */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Archive className="h-4 w-4 text-[#FFC72C]" strokeWidth={2} />
              <h2 className="font-title font-bold uppercase text-[14px] text-[#F4F4F5]">Orders</h2>
            </div>
            <div className="flex items-center gap-1.5 mb-3 flex-wrap">
              <button
                onClick={() => setFilter("")}
                className={`px-2.5 py-1 rounded-md text-[11.5px] ${!filter ? "bg-[#FFC72C] text-[#0B0B0F]" : "bg-[#1C1C24] text-[#9CA3AF]"}`}
              >
                All ({orders.length})
              </button>
              {OP_STATUSES.map((s) => (
                <button
                  key={s.key}
                  onClick={() => setFilter(s.key)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] ${filter === s.key ? "bg-[#FFC72C] text-[#0B0B0F]" : "bg-[#1C1C24] text-[#9CA3AF]"}`}
                >
                  {s.label} ({counts[s.key] ?? 0})
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {sorted.length === 0 && <p className="text-[#9CA3AF] text-[13px]">No orders.</p>}
              {sorted.map((o) => (
                <div key={o.id} className="rounded-[12px] border border-[#26262E] bg-[#14141A] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#FFC72C] text-[15px]">{o.id}</span>
                    <span className={`text-[11.5px] px-2 py-0.5 rounded-md ${STATUS_COLORS[o.status] ?? "bg-[#1C1C24] text-[#9CA3AF]"}`}>
                      {opStatusLabel(o.status).label}
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[#9CA3AF] space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Inbox className="h-3 w-3" strokeWidth={2} />
                      <span className="text-[#F4F4F5]">
                        {o.email || "—"}{o.visitorLabel ? ` (${o.visitorLabel})` : ""}
                      </span>
                    </div>
                    <div>
                      {o.items} item(s) · <b className="text-[#F4F4F5]">{formatPrice(o.totalAud)}</b> AUD
                      {o.warehouseCity ? ` · ${o.warehouseCity}` : ""}
                    </div>
                    <div className="opacity-80">
                      {o.deliveryMethod === "courier" ? "Courier" : "Australia Post"}
                      {o.paymentMethod ? ` · ${o.paymentMethod}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {OP_STATUSES.map((s) => (
                      <button
                        key={s.key}
                        onClick={() => void changeStatus(o.id, s.key)}
                        disabled={o.status === s.key}
                        className={`px-2 py-0.5 rounded-md text-[11px] border border-[#26262E] ${o.status === s.key ? "bg-[#1C1C24] text-[#9CA3AF]" : "bg-transparent text-[#9CA3AF] hover:text-[#FFC72C] hover:border-[#FFC72C]"}`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* ── Colonne conversations ── */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Reply className="h-4 w-4 text-[#FFC72C]" strokeWidth={2} />
              <h2 className="font-title font-bold uppercase text-[14px] text-[#F4F4F5]">Conversations</h2>
            </div>
            <div className="space-y-2">
              {convs.length === 0 && <p className="text-[#9CA3AF] text-[13px]">No conversations yet.</p>}
              {convs.map((c) => (
                <div key={c.clientId} className="rounded-[12px] border border-[#26262E] bg-[#14141A] p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-[#F4F4F5]">
                        {c.orderNumber || "Enquiry"}
                      </span>
                      {c.unread > 0 && (
                        <span className="bg-[#F87171] text-[#fff] text-[10.5px] px-1.5 rounded-full">{c.unread}</span>
                      )}
                      {c.returning && <span className="text-[10.5px] text-[#D4AF37]">returning</span>}
                    </div>
                    <span className="text-[11px] text-[#9CA3AF]">{new Date(c.updatedAt).toLocaleString()}</span>
                  </div>
                  <div className="text-[12px] text-[#9CA3AF]">
                    {[c.label, c.email].filter(Boolean).join(" · ") || "anon"}{" "}
                    {c.lastFrom === "admin" ? "(You: " : ""}
                    <span className="text-[#F4F4F5]">{c.lastText || "…"}</span>
                    {c.lastFrom === "admin" ? ")" : ""}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <button
                      onClick={() => void doReply(c)}
                      className="px-2.5 py-1 rounded-md bg-[#FFC72C] text-[#0B0B0F] text-[11.5px] font-semibold"
                    >
                      ↩️ Reply
                    </button>
                    <button
                      onClick={() => void doHistory(c)}
                      className="px-2.5 py-1 rounded-md bg-[#1C1C24] text-[#9CA3AF] text-[11.5px] hover:text-[#FFC72C]"
                    >
                      History
                    </button>
                    <button
                      onClick={() => void doPurge(c.clientId)}
                      className="px-2.5 py-1 rounded-md bg-[#1C1C24] text-[#9CA3AF] text-[11.5px] hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3 w-3" strokeWidth={2} />
                    </button>
                  </div>

                  {openHistory?.clientId === c.clientId && (
                    <div className="mt-2 space-y-1.5 border-t border-[#26262E] pt-2">
                      {(openHistory.messages as Array<{ from: string; kind: string; text?: string; image?: string; at?: string; seq: number }>).map((m) => (
                        <div key={m.seq} className={`text-[12.5px] rounded-md p-1.5 ${m.from === "client" ? "bg-[#1C1C24] text-[#F4F4F5]" : "bg-[#26262E] text-[#0B0B0F]"}`}>
                          <span className="font-semibold opacity-60">
                            {m.from === "client" ? "👤 client" : "🅰️ support"}
                          </span>{" "}
                          {m.kind === "image" ? (m.text || "📷 photo") : m.text}
                          <span className="text-[10.5px] opacity-60 ml-1">{m.at ? new Date(m.at).toLocaleTimeString() : ""}</span>
                        </div>
                      ))}
                      {openHistory.messages.length === 0 && (
                        <p className="text-[12px] text-[#9CA3AF]">Empty conversation.</p>
                      )}
                      <button
                        onClick={() => setOpenHistory(null)}
                        className="px-2 py-1 rounded-md bg-[#1C1C24] text-[#9CA3AF] text-[11.5px]"
                      >
                        Close
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}