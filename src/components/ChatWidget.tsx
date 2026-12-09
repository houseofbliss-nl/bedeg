// Étape 4 — Widget de chat intégré (façon VapeSpot, port Vapor Lane).
// Bulle flottante en bas à droite + panneau : conversation réelle avec le shop
// via le Durable Object ChatRoom + WebSocket. L'admin répond depuis Telegram
// (bouton ↩️ Reply, relais Étape 3) — le client ne voit que ce panneau.
import {
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { MessageCircle, Send, X, Camera } from "lucide-react";
import { getClientId, getVisitorLabel, readOrderAttach, markOrderAttached, type OrderPlacedInfo } from "@/lib/chat";
import { useMyList } from "@/lib/storage";

interface ChatMessage {
  from: "client" | "admin" | "system";
  kind: "text" | "image";
  text?: string;
  image?: string;
  at?: string;
  seq: number;
}

const WS = () =>
  `${window.location.origin.replace(/^http/, "ws")}/chat/${getClientId()}?username=${encodeURIComponent(getVisitorLabel())}`;

function fmtTime(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

// ────────────────────────────────────────────────────────────────────────────
export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [conn, setConn] = useState<"idle" | "connecting" | "open" | "closed">("idle");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typingAdmin, setTypingAdmin] = useState(false);
  const [readUpto, setReadUpto] = useState(0);
  const [unread, setUnread] = useState(0);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const closedByUserRef = useRef(false);
  const { items } = useMyList();

  // Attache la commande si une commande récente n'a pas encore été rattachée.
  const attachOrder = useCallback(() => {
    const info = readOrderAttach();
    if (!info) return null;
    markOrderAttached(info.order);
    return info;
  }, []);

  const buildUrl = useCallback((info: OrderPlacedInfo | null) => {
    let url = WS();
    if (info && info.email) {
      url += `&email=${encodeURIComponent(info.email)}&order=${encodeURIComponent(info.order)}`;
      if (info.totalAud) url += `&amount=${Math.ceil(info.totalAud)}`;
    }
    return url;
  }, []);

  const connect = useCallback((info: OrderPlacedInfo | null) => {
    if (wsRef.current) {
      try { wsRef.current.close(); } catch { /* ignoré */ }
      wsRef.current = null;
    }
    setConn("connecting");
    let ws: WebSocket;
    try {
      ws = new WebSocket(buildUrl(info));
    } catch {
      setConn("closed");
      return;
    }
    wsRef.current = ws;
    ws.addEventListener("open", () => setConn("open"));
    ws.addEventListener("close", () => {
      if (closedByUserRef.current || wsRef.current !== ws) return;
      wsRef.current = null;
      setConn("closed");
      setTimeout(() => {
        if (!closedByUserRef.current && !wsRef.current) connect(null);
      }, 4000);
    });
    ws.addEventListener("error", () => {
      if (closedByUserRef.current || wsRef.current !== ws) return;
      setConn("closed");
    });
    ws.addEventListener("message", (ev) => {
      let p: Record<string, unknown>;
      try {
        p = JSON.parse(ev.data as string) as Record<string, unknown>;
      } catch {
        return;
      }
      if (p.type === "history") {
        setMessages((p.messages as ChatMessage[]) ?? []);
        setTypingAdmin(false);
        return;
      }
      if (p.type === "message") {
        const m = p.message as ChatMessage;
        if (typeof m?.seq !== "number") return;
        setMessages((prev) => [...prev, m]);
        if (m.from === "admin" && !open) setUnread((n) => n + 1);
        return;
      }
      if (p.type === "typing") {
        setTypingAdmin(Boolean(p.active));
        return;
      }
      if (p.type === "read") {
        setReadUpto(Math.max(readUpto, Number(p.upto) || 0));
        return;
      }
      if (p.type === "delete") {
        const seq = Number(p.seq);
        setMessages((prev) => prev.filter((m) => m.seq !== seq));
        return;
      }
    });
  }, [buildUrl]);

  // ── Cycle de vie : connexion au montage + rattachement de commande ──
  useEffect(() => {
    closedByUserRef.current = false;
    connect(attachOrder());
    const onOrder = (e: Event) => {
      const info = (e as CustomEvent).detail as OrderPlacedInfo | null;
      if (info?.order) {
        markOrderAttached(info.order);
        connect(info);
      }
    };
    window.addEventListener("vape:order-placed", onOrder);
    return () => {
      window.removeEventListener("vape:order-placed", onOrder);
      closedByUserRef.current = true;
      try { wsRef.current?.close(); } catch { /* ignoré */ }
    };
  }, [connect, attachOrder]);

  const sendText = async () => {
    const text = input.trim();
    if (!text || !wsRef.current || conn !== "open") return;
    wsRef.current.send(JSON.stringify({ kind: "text", text }));
    setInput("");
    setSending(false);
  };

  // Image client → WebSocket (binaire) ; légende posée juste avant via frame imageText.
  const sendImage = useCallback(
    async (file: File) => {
      if (!wsRef.current || conn !== "open") return;
      try {
        const img = await loadResized(file, 1400, 0.82);
        setSending(true);
        wsRef.current.send(JSON.stringify({ kind: "imageText", text: "" }));
        wsRef.current.send(img);
        setSending(false);
      } catch (e) {
        console.error("image send KO", e);
        setSending(false);
      }
    },
    [conn],
  );

  const onPickImage = () => {
    const inputFile = document.createElement("input");
    inputFile.type = "file";
    inputFile.accept = "image/*";
    inputFile.onchange = () => {
      const f = inputFile.files?.[0];
      if (f) void sendImage(f);
    };
    inputFile.click();
  };

  const isOpen = open;

  return (
    <>
      {/* ── Bouton flottant (bulle) ── */}
      <button
        type="button"
        onClick={() => {
          if (!isOpen) setUnread(0);
          setOpen(!isOpen);
        }}
        aria-label="Chat with us"
        className="fixed bottom-[76px] right-[20px] z-40 md:bottom-[24px] md:right-[28px] h-[54px] w-[54px] rounded-full bg-[#FFC72C] text-[#0B0B0F] shadow-[0_8px_24px_rgba(255,199,44,.25)] flex items-center justify-center transition-transform hover:scale-105"
      >
        <MessageCircle className="h-6 w-6" strokeWidth={2} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 h-[22px] min-w-[22px] px-1 rounded-full bg-[#0B0B0F] text-[#FFC72C] text-[11px] font-bold flex items-center justify-center border border-[#FFC72C]">
            {unread}
          </span>
        )}
      </button>

      {/* ── Panneau chat ── */}
      {isOpen && (
        <div
          className="fixed z-40 bottom-[132px] md:bottom-[84px] right-[20px] md:right-[28px] w-[calc(100vw-40px)] max-w-[390px] max-h-[min(72vh,560px)] rounded-[16px] border border-[#26262E] bg-[#0B0B0F]/[.97] shadow-[0_24px_60px_rgba(0,0,0,.6)] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#26262E]">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4.5 w-4.5 text-[#FFC72C]" strokeWidth={2} />
              <span className="font-title font-bold uppercase text-[13px] tracking-wide text-[#F4F4F5]">Vapor Lane Support</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="text-[#9CA3AF] hover:text-[#FFC72C]"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>

          {/* Badge statut */}
          <div className="px-4 py-2 flex items-center gap-2 text-[12px]">
            {conn === "open" ? (
              <>
                <span className="h-3.5 w-3.5 rounded-full bg-[#FFC72C]" />
                <span className="text-[#9CA3AF]">Our team usually replies within a couple of minutes.</span>
              </>
            ) : (
              <>
                <span className="h-3.5 w-3.5 rounded-full bg-[#9CA3AF]/50" />
                <span className="text-[#9CA3AF]">Connecting…</span>
              </>
            )}
          </div>

          {/* Messages */}
          <div className="px-3 py-2 space-y-2 flex-1 overflow-y-auto min-h-[180px]">
            {messages.length === 0 && conn === "open" && (
              <p className="text-[12px] text-[#9CA3AF] px-2 py-4">
                👋 Hi there! Ask us anything — a real person will reply here shortly.
              </p>
            )}
            {messages.map((m) => {
              const mine = m.from === "client" || m.from === "system" ? m.from === "client" : false;
              const isSys = m.from === "system";
              return (
                <div key={m.seq} className={isSys ? "px-1" : ""}>
                  {isSys ? (
                    <p className="text-[12px] italic text-[#9CA3AF] leading-relaxed">{m.text}</p>
                  ) : (
                    <div
                      className={`max-w-[85%] ${
                        mine
                          ? "bg-[#2A2A33] text-[#F4F4F5]"
                          : "bg-[#FFC72C] text-[#0B0B0F]"
                      } rounded-[10px] px-3 py-2 ${mine ? "ml-auto" : ""}`}
                    >
                      {m.kind === "image" ? (
                        <img
                          src={m.image}
                          alt={m.text || "photo"}
                          className="rounded-md max-h-[220px] w-full object-contain"
                          loading="lazy"
                        />
                      ) : (
                        <p className="text-[13.5px] leading-snug break-words">{m.text}</p>
                      )}
                      <div className={`mt-1 text-[10px] ${mine ? "text-[#9CA3AF]" : "text-[#0B0B0F]/70"}`}>
                        {fmtTime(m.at)}
                        {mine && m.seq <= readUpto ? " ✓✓" : ""}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {typingAdmin && (
              <p className="text-[12px] italic text-[#9CA3AF] px-2">Support is typing…</p>
            )}
          </div>

          {/* Input */}
          <div className="p-3 border-t border-[#26262E]">
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={onPickImage}
                aria-label="Send a photo"
                className="h-9 px-2.5 rounded-lg bg-[#1C1C24] text-[#9CA3AF] hover:text-[#FFC72C] flex items-center"
              >
                <Camera className="h-4 w-4" strokeWidth={2} />
              </button>
              <input
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  const ws = wsRef.current;
                  if (ws && conn === "open") {
                    ws.send(JSON.stringify({ kind: "typing", active: true }));
                    // fin de frappe après 8 s d'inactivité
                    setTimeout(() => {
                      try {
                        if (wsRef.current) wsRef.current.send(JSON.stringify({ kind: "typing", active: false }));
                      } catch { /* ignoré */ }
                    }, 8000);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void sendText();
                }}
                placeholder="Type your message…"
                className="flex-1 bg-transparent outline-none text-[#F4F4F5] text-[13.5px] px-3 py-2"
              />
              <button
                type="button"
                onClick={() => void sendText()}
                disabled={sending || conn !== "open"}
                aria-label="Send"
                className="h-9 w-10 rounded-lg bg-[#FFC72C] text-[#0B0B0F] flex items-center justify-center disabled:opacity-40"
              >
                <Send className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
            {items.length === 0 && (
              <p className="mt-2 text-[11px] text-[#9CA3AF]">
                Ordering? Add items to your cart and check out — we confirm every order in this chat.
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

// Redimensionne une image côté client (canvas) → JPEG ArrayBuffer, prêt pour la WebSocket.
function loadResized(file: File, maxDim: number, quality: number): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no ctx");
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (b) => {
            URL.revokeObjectURL(url);
            if (!b) return reject(new Error("toBlob failed"));
            resolve(b.arrayBuffer().then((ab) => ab as ArrayBuffer));
          },
          "image/jpeg",
          quality,
        );
      } catch (e) {
        URL.revokeObjectURL(url);
        reject(e);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("img load failed"));
    };
    img.src = url;
  });
}