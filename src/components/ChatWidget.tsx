// Étape 4 — Widget de chat intégré (façon VapeSpot, port Vapor Lane).
// Reprend TOUTES les fonctionnalités du widget vapespot (ref. 789 lignes) en
// identité visuelle Vapor Lane (noir + or, panneau PLEIN ÉCRAN) :
//   • photos étagées multi + légende (ÉTAPE 4, envoi en 2 temps)
//   • accusés ✓ / ✓✓ (readUpto)
//   • Web Push hors ligne (ÉTAPE 6 : modale d'autorisation + bannière denied)
//   • reconnexion à backoff exponentiel (1 s → 30 s)
//   • deadline de frappe admin persistante (2 min, survive à la réouverture)
//   • ouverture par événement CHAT_OPEN_EVENT + param ?openChat (notification cliquée)
//   • retour à la boutique après une commande (règle 28/11)
// Le tout relié au Durable Object ChatRoom + WebSocket (chat maison Vapor Lane).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  Bitcoin,
  Gift,
  Landmark,
  MessageCircle,
  Paperclip,
  Send,
  Wallet,
  X,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import {
  getClientId,
  getVisitorLabel,
  readOrderAttach,
  markOrderAttached,
  type OrderPlacedInfo,
} from "@/lib/chat";
import { ensurePushSubscription, type PushState } from "@/lib/push";
import { useMyList } from "@/lib/storage";

// ── types du protocole (miroir du DO) ──
type ChatMsg = {
  from: "client" | "admin" | "system";
  kind: "text" | "image";
  text?: string;
  image?: string;
  at: string;
  seq: number;
};

type ServerFrame =
  | { type: "history"; messages: ChatMsg[] }
  | { type: "message"; message: ChatMsg }
  | { type: "typing"; active: boolean }
  | { type: "read"; upto: number }
  | { type: "delete"; seq: number }
  // Parcours post-commande : le DO diffuse l'étape active + les réponses possibles
  // (chips). step:"done" = quiz terminé normalement ; step:"cart" = le client a
  // demandé à retourner au panier (on navigue).
  | {
      type: "survey";
      step: string;
      options?: { key: string; label: string; value?: string }[];
      address?: string;
    };

// Réponse possible à une étape (miroir des options du DO).
type SurveyOption = { key: string; label: string; value?: string };

// Icônes des moyens de paiement (Wallet=PayID, Landmark=Bank, Bitcoin=Crypto,
// Gift=Gift card) — pastille ronde or #FFC72C/#0B0B0F, identité Vapor Lane.
// La Step B du quiz les réutilise au lieu des emoji (💠🏦🪙🎁) que le DO plaçait
// dans les labels.
const METHOD_ICONS: Record<string, { Icon: typeof Wallet; label: string }> = {
  payid: { Icon: Wallet, label: "PayID" },
  bank: { Icon: Landmark, label: "Bank Transfer" },
  crypto: { Icon: Bitcoin, label: "Crypto −15%" },
  gift: { Icon: Gift, label: "Gift Card" },
};

// État local du parcours : l'étape active + ses chips + l'adresse connue (pour
// pré-remplir le formulaire). `since` = timestamp (ms) de début de l'étape.
type SurveyState = {
  step: string;
  options: SurveyOption[];
  address: string;
  since: number;
};

type Status = "idle" | "connecting" | "open" | "reconnecting" | "offline";

function fmtTime(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function ChatWidget() {
  const clientId = useMemo(() => getClientId(), []);
  const visitorLabel = useMemo(() => getVisitorLabel(), []);
  // Navigation client-side (TanStack) : retour à la boutique SANS recharge de page
  // → aucun flash de l'ancienne fenêtre au moment de quitter le chat après commande.
  const navigate = useNavigate();
  const { items } = useMyList();

  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  // ÉTAPE 4 : photo(s) en 2 temps — les images choisies sont étagées en aperçu
  // (vignettes + ✕), PAS envoyées ; elles partent quand le client tape Envoyer,
  // avec une légende optionnelle (appliquée à chaque photo).
  const [stagedImages, setStagedImages] = useState<{ url: string; file: File }[]>([]);
  const [adminTyping, setAdminTyping] = useState(false);
  // Étape 2 — réception : jusqu'à quel seq le message client est confirmé reçu
  // chez l'admin (seuil → ses messages passent à la double coche).
  const [readUpto, setReadUpto] = useState(0);
  const [unread, setUnread] = useState(0);
  // ÉTAPE 6 — état de la permission de notification (pour la bannière d'explication).
  const [pushState, setPushState] = useState<PushState>(
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported",
  );
  // ÉTAPE 6 — vrai/faux pour l'écran d'autorisation (immanquable).
  const [showPushPrompt, setShowPushPrompt] = useState(false);

  // ── Parcours post-commande (quiz A→G) ──
  const [survey, setSurvey] = useState<SurveyState | null>(null);
  // Saisie : formulaire adresse (Step D) / téléphone (Step E) ouvert → le chrono
  // se fige tant que le client n'a pas validé (✕ Cancel / ✓ Confirm).
  const [addrOpen, setAddrOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [aStreet, setAStreet] = useState("");
  const [aCity, setACity] = useState("");
  const [aPostcode, setAPostcode] = useState("");
  const [addrErr, setAddrErr] = useState<string | null>(null);
  const [phoneVal, setPhoneVal] = useState("");
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  // Chrono : temps restant (s) pour l'étape en cours ; 0 + non saisi → rappel doux
  // puis avance-auto. null si aucune étape active.
  const [stepMs, setStepMs] = useState<number | null>(null);
  // Le chrono est FIGÉ quand un formulaire (adresse/téléphone) est ouvert.
  const [surveyPaused, setSurveyPaused] = useState(false);
  const startedRef = useRef<string | null>(null); // étape pour laquelle le chrono tourne
  const autoFiredRef = useRef<string | null>(null); // rappel-auto déjà envoyé pour cette étape

  const wsRef = useRef<WebSocket | null>(null);
  const shouldConnectRef = useRef(false);
  const reconnectAttemptRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const closedByUserRef = useRef(false);
  // Statut de frappe côté client → signal léger sur la WS (le DO le relaie à
  // l'admin en "typing…" via sendChatAction). Throttlé : 1 envoi par séquence.
  const typingSentRef = useRef(false);
  const typingStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Étape 1 (Option B) : « Support is typing… » côté client quand l'admin appuie
  // sur ↩️ Reply — auto-effacement après 2 min. On garde une DEADLINE (horodatage)
  // plutôt qu'un booléen simple pour que le statut SURVIVE à la fermeture/réouverture.
  const typingClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingUntilRef = useRef(0); // timestamp (ms) de fin de la fenêtre de frappe
  // Règle 28/11 : le chat s'est ouvert parce que le client vient de passer une
  // commande → en le quittant, il est renvoyé vers la boutique.
  const justPlacedRef = useRef(false);
  // ÉTAPE 6 (déclenchement au BON moment) : la modale d'autorisation n'apparaît
  // PLUS à l'ouverture du chat, mais juste après le 1er message du client (ou le
  // message auto « Order placed… » quand il a commandé sans écrire). Une fois/page.
  const pushPromptShownRef = useRef(false);
  const clientMsgsRef = useRef(0);
  const clientTypedRef = useRef(false);

  const scheduleTypingClear = useCallback(() => {
    if (typingClearRef.current) clearTimeout(typingClearRef.current);
    const remaining = typingUntilRef.current - Date.now();
    if (remaining <= 0) {
      setAdminTyping(false);
      typingClearRef.current = null;
    } else {
      const apply = () => scheduleTypingClearRef.current();
      typingClearRef.current = setTimeout(apply, remaining);
    }
  }, []);
  const scheduleTypingClearRef = useRef(scheduleTypingClear);
  scheduleTypingClearRef.current = scheduleTypingClear;

  // ── construction de l'URL WS (ref+username stables + épinglage commande) ──
  const buildUrl = useCallback(
    (info: OrderPlacedInfo | null) => {
      const base = `${window.location.origin.replace(/^http/, "ws")}/chat/${encodeURIComponent(clientId)}?ref=${encodeURIComponent(clientId)}&username=${encodeURIComponent(visitorLabel)}`;
      if (info && info.email) {
        const u = new URL(base);
        u.searchParams.set("email", info.email);
        u.searchParams.set("order", info.order);
        if (info.totalAud) u.searchParams.set("amount", String(Math.ceil(info.totalAud)));
        return u.toString();
      }
      return base;
    },
    [clientId, visitorLabel],
  );

  // ── ouverture de la WebSocket (stable : lit les refs, jamais de closure périmée) ──
  const openWs = useCallback(
    (info: OrderPlacedInfo | null = null) => {
      const ws = wsRef.current;
      if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
      setStatus("connecting");
      let next: WebSocket;
      try {
        next = new WebSocket(buildUrl(info));
      } catch {
        setStatus("offline");
        scheduleReconnectRef.current();
        return;
      }
      wsRef.current = next;
      next.onopen = () => {
        setStatus("open");
        closedByUserRef.current = false;
      };
      next.onmessage = (e) => {
        let d: ServerFrame;
        try {
          d = JSON.parse(String(e.data)) as ServerFrame;
        } catch {
          return; // frame inconnue ignorée
        }
        if (d.type === "typing" && d.active) {
          typingUntilRef.current = Date.now() + 120000;
          setAdminTyping(true);
          scheduleTypingClearRef.current();
        } else if (d.type === "read") {
          setReadUpto((u) => Math.max(u, d.upto));
        } else if (d.type === "delete") {
          setMessages((m) => m.filter((x) => x.seq !== d.seq));
        } else if (d.type === "survey") {
          // Parcours post-commande : nouvelle étape (chips) / fin de quiz / retour panier.
          if (d.step === "done") {
            setSurvey(null);
          } else if (d.step === "cart") {
            // Le client a demandé à revenir au panier (Step C « I need a change »).
            // On ferme le chat et on le ramène au panier en navigation client-side.
            setSurvey(null);
            setOpen(false);
            shouldConnectRef.current = false;
            try {
              wsRef.current?.close();
            } catch {
              /* ignoré */
            }
            wsRef.current = null;
            justPlacedRef.current = false;
            navigate({ to: "/my-list" });
          } else {
            setSurvey({
              step: d.step,
              options: d.options || [],
              address: d.address || "",
              since: Date.now(),
            });
          }
        } else if (d.type === "history") {
          const msgs = d.messages || [];
          setMessages(msgs);
          clientMsgsRef.current = 0;
          clientTypedRef.current = false;
          // Réouverture : on RESTAURE « Support is typing… » si la fenêtre des 2 min
          // n'est pas finie (au lieu de l'effacer aveuglément au reconnect).
          if (Date.now() >= typingUntilRef.current) setAdminTyping(false);
          else setAdminTyping(true);
          scheduleTypingClearRef.current();
          // ÉTAPE 6 — cas commande SANS écrire (messages déjà dans l'historique) :
          // on offre le push si l'historique contient le « please wait » de l'admin
          // et AUCUN vrai message tapé par le client.
          if (!pushPromptShownRef.current && justPlacedRef.current) {
            const hasStepA = msgs.some(
              (mm) =>
                mm.from === "system" && /✅ Order placed/.test(mm.text || ""),
            );
            const typedByClient = msgs.some(
              (mm) =>
                mm.from === "client" && !/\bhas been placed\b/.test(mm.text || ""),
            );
            if (hasStepA && !typedByClient) offerPushAfterClientMsgRef.current();
          }
        } else if (d.type === "message" && d.message) {
          const m = d.message;
          setMessages((prev) => [...prev, m]);
          if (m.from === "admin") {
            if (!open) setUnread((n) => n + 1);
            // Une vraie réponse de l'admin met fin à « typing ».
            typingUntilRef.current = 0;
            setAdminTyping(false);
            if (typingClearRef.current) {
              clearTimeout(typingClearRef.current);
              typingClearRef.current = null;
            }
            // ÉTAPE 6 — (RASSURANCE ADMIN SUPPRIMÉE 12/12 : l'ancien « has been
            // received » n'existe plus — Step A gère la rassurance). Le popup push
            // est offert sur le message SYSTÈME de Step A juste après la commande.
          }
          // ÉTAPE 6 — cas commande SANS écrire : le popup apparaît après la
          // rassurance auto de Step A (from:"system", « ✅ Order placed — »).
          if (
            m.from === "system" &&
            m.kind === "text" &&
            /✅ Order placed/.test(m.text || "")
          ) {
            offerPushAfterClientMsgRef.current();
          }
          // ÉTAPE 6 — message RÉEL tapé par le client (écho) → on offre le popup après
          // son 1er message. Le message auto « Order … has been placed » (client sans
          // écriture) n'est PAS un vrai message tapé.
          if (m.from === "client") {
            const autoOrder = m.kind === "text" && /\bhas been placed\b/.test(m.text || "");
            if (!autoOrder) {
              clientTypedRef.current = true;
              clientMsgsRef.current += 1;
              if (clientMsgsRef.current === 1) offerPushAfterClientMsgRef.current();
            }
          }
        }
      };
      next.onclose = () => {
        setStatus("offline");
        scheduleReconnectRef.current();
      };
      next.onerror = () => {
        /* onclose suit */
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [buildUrl],
  );

  // ── reconnexion à backoff exponentiel (via ref pour briser le cycle openWs↔schedule) ──
  const scheduleReconnect = useCallback(() => {
    if (!shouldConnectRef.current || closedByUserRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    const n = Math.min(reconnectAttemptRef.current++, 6);
    const delay = Math.min(1000 * Math.pow(2, n), 30000);
    setStatus("reconnecting");
    timerRef.current = setTimeout(() => {
      reconnectAttemptRef.current = 0;
      openWsRef.current();
    }, delay);
  }, []);

  const openWsRef = useRef(openWs);
  openWsRef.current = openWs;
  const scheduleReconnectRef = useRef(scheduleReconnect);
  scheduleReconnectRef.current = scheduleReconnect;

  // ── ÉTAPE 6 — modale d'autorisation push ──
  const shouldAskPush = () => {
    if (typeof window === "undefined" || !("Notification" in window)) return false;
    if (Notification.permission !== "default") return false;
    try {
      return sessionStorage.getItem("vape:pushdismiss") !== "1";
    } catch {
      return true;
    }
  };
  const maybePromptPush = useCallback(() => {
    if (shouldAskPush()) setShowPushPrompt(true);
  }, []);

  const turnOnPush = useCallback(() => {
    setShowPushPrompt(false);
    void ensurePushSubscription(clientId).then((s) =>
      setPushState((prev) => (prev === "granted" ? prev : s)),
    );
  }, [clientId]);

  const notNowPush = useCallback(() => {
    setShowPushPrompt(false);
    try {
      sessionStorage.setItem("vape:pushdismiss", "1");
    } catch {
      /* ignoré */
    }
  }, []);

  const offerPushAfterClientMsg = useCallback(() => {
    if (pushPromptShownRef.current) return;
    pushPromptShownRef.current = true;
    maybePromptPush();
  }, [maybePromptPush]);
  const offerPushAfterClientMsgRef = useRef(offerPushAfterClientMsg);
  offerPushAfterClientMsgRef.current = offerPushAfterClientMsg;

  const openPanel = useCallback(() => {
    if (open) return;
    setOpen(true);
    setUnread(0);
    shouldConnectRef.current = true;
    reconnectAttemptRef.current = 0;
    closedByUserRef.current = false;
    openWsRef.current();
  }, [open]);

  const closePanel = useCallback(() => {
    setOpen(false);
    // ÉTAPE 4 : libère les aperçus photos si on ferme le chat (évite une fuite mémoire).
    setStagedImages((s) => {
      s.forEach((x) => URL.revokeObjectURL(x.url));
      return [];
    });
    closedByUserRef.current = true;
    shouldConnectRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (typingClearRef.current) {
      clearTimeout(typingClearRef.current);
      typingClearRef.current = null;
    }
    try {
      wsRef.current?.close();
    } catch {
      /* ignoré */
    }
    wsRef.current = null;
    // Après une commande : fermeture du chat → retour à la boutique (règle 28/11),
    // en navigation client-side (pas de rechargement → pas de flash du popup).
    if (justPlacedRef.current) {
      justPlacedRef.current = false;
      navigate({ to: "/" });
    }
  }, [navigate]);

  // ── cycle de vie : montage + commande + boutons « Chat » + ?openChat ──
  useEffect(() => {
    const info = readOrderAttach();
    if (info) {
      markOrderAttached(info.order);
      // On ne force PAS l'ouverture au montage ; la commande rattachée sert au
      // prochain connect (historique épinglé sur VL-XXXX).
      openWsRef.current(info);
    } else {
      openWsRef.current(null);
    }

    const onOrder = (e: Event) => {
      const d = (e as CustomEvent).detail as OrderPlacedInfo | null;
      if (!d?.order) return;
      markOrderAttached(d.order);
      reconnectAttemptRef.current = 0;
      setOpen(true);
      setUnread(0);
      justPlacedRef.current = true; // le chat s'ouvre après une commande
      shouldConnectRef.current = true;
      closedByUserRef.current = false;
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          /* ignoré */
        }
        wsRef.current = null;
      }
      openWsRef.current(d);
    };
    window.addEventListener("vape:order-placed", onOrder);

    // 28/11 : boutons « Chat » du site (Header/Hero/Sidebar/barre du bas) →
    // ouvrent le widget directement, sans ancrer de commande.
    const openH = () => {
      reconnectAttemptRef.current = 0;
      setOpen(true);
      setUnread(0);
      shouldConnectRef.current = true;
      closedByUserRef.current = false;
      openWsRef.current();
    };
    window.addEventListener("vape:chat-open", openH);

    // ÉTAPE 6 : une notification cliquée (« ?openChat=1 ») rouvre le site → quand
    // le widget se monte, s'il y a ce paramètre, on ouvre DIRECTEMENT le chat.
    const params = new URLSearchParams(location.search);
    if (params.has("openChat")) {
      try {
        history.replaceState(history.state, "", location.pathname + location.search.replace(/[?&]openChat(=[^&]*)?/, ""));
      } catch {
        /* ignoré */
      }
      reconnectAttemptRef.current = 0;
      setOpen(true);
      shouldConnectRef.current = true;
      closedByUserRef.current = false;
      openWsRef.current();
    }

    return () => {
      window.removeEventListener("vape:order-placed", onOrder);
      window.removeEventListener("vape:chat-open", openH);
      closedByUserRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      try {
        wsRef.current?.close();
      } catch {
        /* ignoré */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // auto-scroll vers le bas
  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, status, open]);

  // ── signal « le client écrit » (throttlé : 1 envoi par séquence, stop 2.5 s) ──
  const notifyTyping = (active: boolean) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== 1) return;
    if (typingStopRef.current) {
      clearTimeout(typingStopRef.current);
      typingStopRef.current = null;
    }
    if (active) {
      if (!typingSentRef.current) {
        typingSentRef.current = true;
        try {
          ws.send(JSON.stringify({ kind: "typing", active: true }));
        } catch {
          /* ignoré */
        }
      }
      typingStopRef.current = setTimeout(() => notifyTyping(false), 2500);
    } else if (typingSentRef.current) {
      typingSentRef.current = false;
      try {
        ws.send(JSON.stringify({ kind: "typing", active: false }));
      } catch {
        /* ignoré */
      }
    }
  };

  // ── envoi ──
  const send = () => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== 1) {
      setStatus("offline");
      openWsRef.current();
      return; // on garde le contenu, l'utilisateur peut renvoyer
    }
    // Coupe la frappe avant d'envoyer (sinon la pastille continuerait après le message).
    if (typingStopRef.current) {
      clearTimeout(typingStopRef.current);
      typingStopRef.current = null;
    }
    if (typingSentRef.current) {
      typingSentRef.current = false;
      try {
        ws.send(JSON.stringify({ kind: "typing", active: false }));
      } catch {
        /* ignoré */
      }
    }
    // ÉTAPE 4 : photo(s) en 2 temps — envoie les images étagées. La légende saisie
    // (si présente) accompagne CHAQUE photo : quel que soit le nombre choisi,
    // le texte part bien.
    if (stagedImages.length > 0) {
      const caption = input.trim();
      const urls = stagedImages.map((s) => s.url);
      Promise.all(
        stagedImages.map((s) => loadResized(s.file, 1400, 0.82)),
      )
        .then((bufs) => {
          stagedImages.forEach((_img, i) => {
            try {
              ws.send(JSON.stringify({ kind: "imageText", text: caption }));
            } catch {
              /* ignoré */
            }
            try {
              ws.send(bufs[i]);
            } catch {
              /* ignoré */
            }
          });
        })
        .catch(() => {
          /* lecture/redimensionnement impossible — ignoré */
        });
      urls.forEach((u) => URL.revokeObjectURL(u));
      setStagedImages([]);
      setInput("");
      return;
    }
    const text = input.trim();
    if (!text) return;
    ws.send(JSON.stringify({ kind: "text", text }));
    setInput("");
  };

  // ÉTAPE 4 : envoi en 2 temps — on n'envoie PAS les photos à la sélection, on les
  // étage en aperçu (plusieurs possibles). L'envoi part quand le client tape Envoyer.
  const onImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    const next = files.map((f) => ({ url: URL.createObjectURL(f), file: f }));
    setStagedImages((s) => [...s, ...next]);
  };

  const cancelImage = (i: number) => {
    const img = stagedImages[i];
    if (img) URL.revokeObjectURL(img.url);
    setStagedImages((s) => s.filter((_, idx) => idx !== i));
  };

  // ── Parcours post-commande : réponses + chrono + formulaires ──

  // Envoie la réponse du client à l'étape active au DO ({kind:"step"}).
  const sendStep = (pick: string, value?: string) => {
    const st = survey;
    const ws = wsRef.current;
    if (!st || !ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify({ kind: "step", step: st.step, pick, value }));
    } catch {
      /* ignoré */
    }
  };

  // Clic sur une chip d'étape. Pour Step D « Change address » / Step E « Add my
  // number », on ouvre le formulaire (et on fige le chrono) au lieu d'envoyer :
  // la réponse part seulement à la validation.
  const onAnswer = (opt: SurveyOption) => {
    const st = survey;
    if (!st) return;
    if (st.step === "D" && opt.key === "change" && opt.value === "form") {
      setSurveyPaused(true);
      setAddrOpen(true);
      return;
    }
    if (st.step === "E" && opt.key === "phone" && opt.value === "type") {
      setSurveyPaused(true);
      setPhoneOpen(true);
      return;
    }
    // ⚠️ On transmet opt.value : le DO au Step B exige `pick==="method" && value`
    // (sinon le clic n'entre dans aucune branche → bouton « figé », rien n'avance).
    sendStep(opt.key, opt.value);
  };

  // Découpe "21 Marina Drive, Ascot WA" en street / city / postcode pour pré-remplir
  // le formulaire d'adresse du Step D.
  const splitAddr = (addr: string) => {
    const parts = addr.split(",").map((s) => s.trim());
    let street = parts[0] || "";
    let city = "";
    let postcode = "";
    if (parts.length >= 2) {
      const seg = parts.slice(1).join(" ").trim().split(/\s+/);
      if (seg.length && /^\d{4}$/.test(seg[seg.length - 1])) postcode = seg.pop()!;
      city = seg.join(" ") || "";
    }
    return { street, city, postcode };
  };

  const confirmAddr = () => {
    const street = aStreet.trim();
    const city = aCity.trim();
    const postcode = aPostcode.trim();
    // Validation « raisonnable » — DANS le chat uniquement (le site reste inchangé).
    if (street.length < 5 || !/\d/.test(street)) {
      setAddrErr("Please check: street name with a number (e.g. 21 Marina Dr)");
      return;
    }
    if (city.replace(/[^A-Za-z]/g, "").length < 2) {
      setAddrErr("Please check the city / suburb");
      return;
    }
    if (postcode && !/^\d{4}$/.test(postcode)) {
      setAddrErr("Postcode (optional) must be 4 digits");
      return;
    }
    const formatted = postcode ? `${street}, ${city} ${postcode}` : `${street}, ${city}`;
    setAddrErr(null);
    setSurveyPaused(false);
    setAddrOpen(false);
    sendStep("change", formatted); // nouvelle adresse → récap + notif TG
  };
  const cancelAddr = () => {
    setSurveyPaused(false);
    setAddrOpen(false);
    setAddrErr(null);
  };

  const confirmPhone = () => {
    const p = phoneVal.trim();
    const digits = p.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 12) {
      setPhoneErr("Please enter a valid phone number (e.g. 04XX XXX XXX)");
      return;
    }
    setPhoneErr(null);
    setSurveyPaused(false);
    setPhoneOpen(false);
    sendStep("phone", p);
  };
  const cancelPhone = () => {
    setSurveyPaused(false);
    setPhoneOpen(false);
    setPhoneErr(null);
  };

  // Rappel doux : après 60 s sans réponse, on avance avec un défaut (l'étape ne
  // bloque jamais, conformément au cahier des charges). Le DO ignore toute réponse
  // périmée, donc un double envoi est sans risque.
  const autoAdvance = (step: string) => {
    if (step === "B") sendStep("none");
    else if (step === "C") sendStep("confirm");
    else if (step === "D") sendStep("confirm");
    else if (step === "E") sendStep("skip");
  };

  // Chrono de chaque étape : 60 s, progrès affiché en barre. Figé quand un
  // formulaire est ouvert. À 0 → rappel doux puis avance-auto une seule fois.
  useEffect(() => {
    if (!survey) {
      setStepMs(null);
      startedRef.current = null;
      autoFiredRef.current = null;
      setSurveyPaused(false);
      return;
    }
    if (startedRef.current !== survey.step) {
      startedRef.current = survey.step;
      autoFiredRef.current = null;
      setSurveyPaused(false);
      setAddrOpen(false);
      setPhoneOpen(false);
      setAddrErr(null);
      setPhoneErr(null);
      if (survey.step === "D") {
        const { street, city, postcode } = splitAddr(survey.address);
        setAStreet(street);
        setACity(city);
        setAPostcode(postcode);
      }
      setStepMs(60000);
      return;
    }
    if (surveyPaused) return; // formulaire ouvert → chrono figé
    if (stepMs === null) return;
    if (stepMs <= 0) {
      if (autoFiredRef.current !== survey.step) {
        autoFiredRef.current = survey.step; // une seule fois par étape
        autoAdvance(survey.step);
      }
      return;
    }
    const t = setTimeout(() => setStepMs((s) => (s === null ? null : s - 1000)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [survey, stepMs, surveyPaused]);

  // Remise à zéro du chrono si l'utilisateur ferme le chat.
  useEffect(() => {
    if (!open) {
      setSurvey(null);
      setAddrOpen(false);
      setPhoneOpen(false);
      setSurveyPaused(false);
    }
  }, [open]);

  const isOpen = open;

  return (
    <>
      <style>{`
        @keyframes typingBounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-4px)} }
        .typing-dot{ width:6px;height:6px;border-radius:9999px;background:#FFC72C;opacity:.55;display:inline-block;animation:typingBounce 1.2s infinite ease-in-out; }
      `}</style>

      {/* ── Bouton flottant (bulle or) ── */}
      {!isOpen && (
        <button
          type="button"
          aria-label="Open live chat"
          onClick={openPanel}
          className="fixed bottom-[76px] right-[20px] z-40 md:bottom-[24px] md:right-[28px] h-[54px] w-[54px] rounded-full bg-[#FFC72C] text-[#0B0B0F] shadow-[0_8px_24px_rgba(255,199,44,.25)] flex items-center justify-center transition-transform hover:scale-105"
        >
          <MessageCircle className="h-6 w-6" strokeWidth={2} />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 h-[22px] min-w-[22px] px-1 rounded-full bg-[#0B0B0F] text-[#FFC72C] text-[11px] font-bold flex items-center justify-center border border-[#FFC72C]">
              {unread}
            </span>
          )}
        </button>
      )}

      {/* ── Panneau chat — PLEIN ÉCRAN, identité Vapor Lane ── */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B0B0F] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#26262E] bg-[#0B0B0F]/[.98]">
            <div className="flex items-center gap-2.5">
              <MessageCircle className="h-5 w-5 text-[#FFC72C]" strokeWidth={2} />
              <div>
                <p className="font-title font-bold uppercase text-[14px] tracking-wide text-[#F4F4F5]">Vapor Lane Support</p>
                <p className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF] mt-0.5">
                  {adminTyping ? (
                    <>
                      <span className="h-2 w-2 rounded-full bg-[#FFC72C] animate-pulse" />
                      Support is typing…
                    </>
                  ) : (
                    <>
                      <span className="h-2 w-2 rounded-full bg-[#FFC72C]" />
                      Support online — a real person replies
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close chat"
              onClick={closePanel}
              className="text-[#9CA3AF] hover:text-[#FFC72C]"
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>

          {/* ÉTAPE 6 — navigateur qui bloque les notifications : message court et humain. */}
          {pushState === "denied" && (
            <div className="px-4 py-2 bg-[#1C1C24] border-b border-[#26262E] text-[11.5px] text-[#D6A41E] leading-snug">
              Browser notifications are off — so we can&apos;t ping you when you leave the site. You&apos;ll
              still see our replies here when you come back.
            </div>
          )}

          {/* ÉTAPE 6 — écran d'autorisation plein ÉCRAN, centré, immanquable. Le popup
             natif (2 choix) suit au clic sur « Activer ». */}
          {showPushPrompt && (
            <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/70 px-6">
              <div className="w-full max-w-sm rounded-2xl bg-[#14141A] border border-[#26262E] p-6 text-center shadow-2xl">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#1C1C24]">
                  <MessageCircle className="h-7 w-7 text-[#FFC72C]" strokeWidth={2} />
                </div>
                <h3 className="mt-3 text-[17px] font-bold text-[#F4F4F5]">
                  Get notified when we reply
                </h3>
                <p className="mt-1.5 text-[13px] text-[#9CA3AF] leading-snug">
                  Turn on notifications so you don&apos;t miss our reply — even if you
                  leave the site.
                </p>
                <p className="mt-2 text-[11.5px] text-[#71717A] leading-snug">
                  One more step: your browser will ask for permission at the top of the
                  page — tap Allow there.
                </p>
                <button
                  type="button"
                  onClick={turnOnPush}
                  className="mt-5 w-full rounded-xl bg-[#FFC72C] py-3 text-[15px] font-semibold text-[#0B0B0F] hover:opacity-90 transition-opacity"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={notNowPush}
                  className="mt-2 w-full rounded-xl py-2 text-[13.5px] text-[#9CA3AF] hover:bg-[#1C1C24]"
                >
                  Not now
                </button>
              </div>
            </div>
          )}

          {/* Messages */}
          <div ref={listRef} className="px-4 py-3 space-y-2 flex-1 overflow-y-auto">
            {messages.length === 0 && (
              <p className="text-[13px] text-[#9CA3AF] px-2 py-4 leading-snug">
                👋 Hi there! Ask us anything — delivery, payment, a recommendation. A real person
                replies here, usually within a couple of minutes.
              </p>
            )}
            {messages.map((m) => {
              if (m.from === "system") {
                return (
                  <div key={m.seq} className="flex justify-center">
                    <div className="max-w-[90%] text-center rounded-xl bg-[#1C1C24] border border-[#26262E] px-3 py-2 text-[12.5px] text-[#9CA3AF] leading-snug whitespace-pre-line">
                      {m.text}
                    </div>
                  </div>
                );
              }
              const mine = m.from === "client";
              // Étape 2 : l'accusé (✓ / ✓✓) est collé au bout du message, à droite,
              // comme les messageries (WhatsApp). Sur les messages du client.
              const receipt = mine ? (
                m.seq <= readUpto ? (
                  <CheckCheck className="h-3 w-3 shrink-0 text-[#9BE29B]" />
                ) : (
                  <Check className="h-3 w-3 shrink-0 text-[#71717A]" />
                )
              ) : null;
              const timeStr = fmtTime(m.at);
              return (
                <div key={m.seq} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-[10px] px-3 py-2 text-[13.5px] leading-snug whitespace-pre-line ${
                      mine
                        ? "bg-[#2A2A33] text-[#F4F4F5] rounded-br-sm ml-auto"
                        : "bg-[#FFC72C] text-[#0B0B0F] rounded-bl-sm"
                    }`}
                  >
                    {m.kind === "image" && m.image ? (
                      <>
                        <img
                          src={m.image}
                          alt="Shared photo"
                          loading="lazy"
                          className="max-h-64 w-full rounded-lg object-contain bg-black"
                        />
                        {m.text ? (
                          <p className="mt-1.5 text-[13px] whitespace-pre-line break-words break-all">
                            {m.text}
                          </p>
                        ) : null}
                        <div
                          className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] leading-none ${
                            mine ? "text-[#9CA3AF]" : "text-[#0B0B0F]/70"
                          }`}
                        >
                          {timeStr}
                          {receipt}
                        </div>
                      </>
                    ) : (
                      <div className="flex items-end gap-1.5">
                        <span className="whitespace-pre-line break-words">{m.text}</span>
                        <span
                          className={`shrink-0 text-[10px] leading-none ${
                            mine ? "text-[#9CA3AF]" : "text-[#0B0B0F]/70"
                          }`}
                        >
                          {timeStr}
                        </span>
                        {receipt}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {adminTyping && (
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-[10px] px-3 py-2.5 bg-[#1C1C24] border border-[#26262E] text-[#F4F4F5] rounded-bl-sm flex items-center gap-1.5">
                  <span className="typing-dot" />
                  <span className="typing-dot" style={{ animationDelay: "150ms" }} />
                  <span className="typing-dot" style={{ animationDelay: "300ms" }} />
                  <span className="ml-1.5 text-[12px] text-[#9CA3AF]">Support is typing…</span>
                </div>
              </div>
            )}
          </div>

          {/* ── Parcours post-commande : étape active (chips) / formulaires ── */}
          {survey && addrOpen && (
            <div className="border-t border-[#26262E] bg-[#0B0B0F] px-3 py-2.5">
              <p className="mb-2 text-[11px] text-[#9CA3AF]">
                ⏸ Countdown paused — take your time. Update your delivery address:
              </p>
              <div className="space-y-2">
                <input
                  value={aStreet}
                  onChange={(e) => setAStreet(e.target.value)}
                  placeholder="Street &amp; number"
                  className={`w-full rounded-lg border bg-[#14141A] px-2.5 py-1.5 text-[13px] text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FFC72C] ${
                    addrErr ? "border-[#F87171]" : "border-[#2A2A33]"
                  }`}
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={aCity}
                    onChange={(e) => setACity(e.target.value)}
                    placeholder="City / suburb"
                    className="w-full rounded-lg border border-[#2A2A33] bg-[#14141A] px-2.5 py-1.5 text-[13px] text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FFC72C]"
                  />
                  <input
                    value={aPostcode}
                    onChange={(e) => setAPostcode(e.target.value)}
                    placeholder="Postcode (optional)"
                    className="w-full rounded-lg border border-[#2A2A33] bg-[#14141A] px-2.5 py-1.5 text-[13px] text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FFC72C]"
                  />
                </div>
                {addrErr && (
                  <p className="text-[11.5px] text-[#F87171]">{addrErr}</p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={cancelAddr}
                    className="flex-1 rounded-lg border border-[#2A2A33] bg-[#14141A] px-3 py-2 text-[13px] text-[#9CA3AF] hover:bg-[#1C1C24]"
                  >
                    ✕ Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmAddr}
                    className="flex-1 rounded-lg bg-[#FFC72C] px-3 py-2 text-[13px] font-semibold text-[#0B0B0F] hover:bg-[#E6B324]"
                  >
                    ✓ Confirm
                  </button>
                </div>
              </div>
            </div>
          )}

          {survey && phoneOpen && (
            <div className="border-t border-[#26262E] bg-[#0B0B0F] px-3 py-2.5">
              <p className="mb-2 text-[11px] text-[#9CA3AF]">
                ⏸ Countdown paused — take your time. Your phone number (in case the courier needs you):
              </p>
              <input
                value={phoneVal}
                onChange={(e) => setPhoneVal(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && confirmPhone()}
                placeholder="04XX XXX XXX"
                inputMode="tel"
                className={`w-full rounded-lg border bg-[#14141A] px-2.5 py-1.5 text-[13px] text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-[#FFC72C] ${
                  phoneErr ? "border-[#F87171]" : "border-[#2A2A33]"
                }`}
              />
              {phoneErr && <p className="mt-1 text-[11.5px] text-[#F87171]">{phoneErr}</p>}
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={cancelPhone}
                  className="flex-1 rounded-lg border border-[#2A2A33] bg-[#14141A] px-3 py-2 text-[13px] text-[#9CA3AF] hover:bg-[#1C1C24]"
                >
                  ✕ Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmPhone}
                  className="flex-1 rounded-lg bg-[#FFC72C] px-3 py-2 text-[13px] font-semibold text-[#0B0B0F] hover:bg-[#E6B324]"
                >
                  ✓ Confirm
                </button>
              </div>
            </div>
          )}

          {survey && !addrOpen && !phoneOpen && (
            <div className="border-t border-[#26262E] bg-[#0B0B0F] px-3 py-2.5">
              <div className="mb-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1C1C24]">
                  <div
                    className="h-full rounded-full bg-[#FFC72C] transition-all duration-1000 ease-linear"
                    style={{
                      width: `${
                        surveyPaused ? 100 : Math.max(0, ((stepMs ?? 0) / 60000) * 100)
                      }%`,
                    }}
                  />
                </div>
                {stepMs != null && stepMs <= 30000 && !surveyPaused ? (
                  <span className="whitespace-nowrap text-[10.5px] text-[#9CA3AF]">
                    Still here — tap an option when you&apos;re ready
                  </span>
                ) : (
                  <span className="whitespace-nowrap text-[10.5px] text-[#F5B91F]">
                    {surveyPaused ? "⏸ Paused" : `${Math.ceil((stepMs ?? 0) / 1000)}s`}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {survey.options.map((opt, i) => {
                  // Step B = choix de méthode → on affiche l'icône en pastille ronde,
                  // façon paiement Vapor Lane (or/noir), au lieu des emoji du DO.
                  const method = survey.step === "B" ? METHOD_ICONS[opt.value || ""] : null;
                  const isMethod = Boolean(method);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => onAnswer(opt)}
                      className={`rounded-lg border px-3 py-2.5 text-center text-[13px] font-medium transition-colors ${
                        survey.options.length > 2
                          ? "border-[#2A2A33] bg-[#1C1C24] text-[#F4F4F5] hover:border-[#FFC72C] hover:bg-[#26262E]"
                          : "border-[#FFC72C]/30 bg-[#FFC72C]/10 text-[#FFC72C] hover:bg-[#FFC72C]/20"
                      } ${isMethod ? "flex items-center justify-center gap-2 py-2.5" : ""}`}
                    >
                      {method ? (
                        <>
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFC72C] text-[#0B0B0F]">
                            <method.Icon className="h-4 w-4" />
                          </span>
                          <span className="text-left">{method.label}</span>
                        </>
                      ) : (
                        opt.label
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Input */}
          <div className="p-3 border-t border-[#26262E]">
            {/* ÉTAPE 4 : aperçus des photos étagées, PAS encore envoyées */}
            {stagedImages.length > 0 && (
              <div className="mb-2 flex items-center gap-2.5">
                {stagedImages.length > 1 ? (
                  <div className="flex gap-1.5">
                    {stagedImages.map((img, i) => (
                      <div key={i} className="relative shrink-0">
                        <img
                          src={img.url}
                          alt={`Photo preview ${i + 1}`}
                          className="h-12 w-12 rounded-lg border border-[#26262E] object-cover"
                        />
                        <button
                          type="button"
                          aria-label="Remove photo"
                          onClick={() => cancelImage(i)}
                          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FFC72C] text-[#0B0B0F]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="relative shrink-0">
                    <img
                      src={stagedImages[0].url}
                      alt="Photo preview"
                      className="h-12 w-12 rounded-lg border border-[#26262E] object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => cancelImage(0)}
                      className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FFC72C] text-[#0B0B0F]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <span className="flex-1 text-[12px] text-[#9CA3AF]">
                  {stagedImages.length === 1
                    ? "Photo ready — tap send to share it"
                    : `${stagedImages.length} photos ready — tap send to share them`}
                </span>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                type="file"
                accept="image/*"
                multiple
                ref={fileRef}
                className="hidden"
                onChange={onImage}
              />
              <button
                type="button"
                aria-label="Send photo"
                onClick={() => fileRef.current?.click()}
                className="shrink-0 h-9 px-2.5 rounded-lg bg-[#1C1C24] text-[#9CA3AF] hover:text-[#FFC72C] flex items-center"
              >
                <Paperclip className="h-4 w-4" strokeWidth={2} />
              </button>
              <textarea
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  notifyTyping(e.target.value.trim().length > 0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                placeholder={stagedImages.length > 0 ? "Add a caption…" : "Type your message…"}
                className="flex-1 resize-none bg-transparent outline-none text-[#F4F4F5] text-[13.5px] px-3 py-2 placeholder:text-[#71717A]"
              />
              <button
                type="button"
                aria-label="Send"
                onClick={send}
                disabled={!input.trim() && stagedImages.length === 0}
                className={`shrink-0 h-9 w-10 rounded-lg flex items-center justify-center transition-colors ${
                  input.trim() || stagedImages.length > 0
                    ? "bg-[#FFC72C] text-[#0B0B0F]"
                    : "bg-[#1C1C24] text-[#71717A] cursor-not-allowed"
                }`}
              >
                <Send className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
            {items.length === 0 && (
              <p className="mt-2 text-[11px] text-[#71717A]">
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
