import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useLocation } from "@tanstack/react-router";
import { useAgeVerified } from "@/lib/storage";

/*
 * Modale « Adults only » façon auvaper — noir + or.
 *
 * Relevé du cahier des charges utilisatrice (09/12) : carte centrale translucide
 * avec lueur dorée, cercle « 18+ », titre « ADULTS ONLY », description, ligne de
 * livraison 🛵, question, deux boutons, avertissement. Deux écarts ASSUMÉS :
 *   1. LOGO = la photo du logo Vapor Lane (demande explicite de l'utilisatrice :
 *      « garde la photo de notre logo actuel ») → le « logo texte » du cahier est ignoré.
 *   2. Fond = dégradé noir → or très sombre en pur code (comme le reste du site,
 *      zéro image importée) — le « fond fumée dorée » du cahier n'est pas nécessaire.
 * Le contenu reste 100 % à nous et véridique (livraison, âge, avertissement légal).
 */

export function AgeGate({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  // La page admin secrète (`/op/<slug>`) et le tracking ne passent pas par le
  // gardien 18+ : ce sont des pages internes, pas du catalogue public.
  const isInternal = location.pathname.startsWith("/op/") || location.pathname === "/track";
  const { verified, verify } = useAgeVerified();
  const [hidden, setHidden] = useState(isInternal || verified);
  const [fading, setFading] = useState(false);
  const [loading, setLoading] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (verified || isInternal) {
      setFading(true);
      const t = setTimeout(() => setHidden(true), isInternal ? 0 : 300);
      return () => clearTimeout(t);
    }
  }, [verified, isInternal]);

  // Focus auto sur le premier bouton + piège à focus (Tab / Shift+Tab bouclent
  // dans la carte) — cahier des charges. On ne ferme PAS par clic sur le fond
  // ni par Échap (obligatoire, comportement déjà en place).
  useEffect(() => {
    if (hidden || fading) return;
    const node = dialogRef.current;
    if (!node) return;
    const focusables = node.querySelectorAll<HTMLElement>(
      'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (focusables.length > 0) focusables[0].focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = node.querySelectorAll<HTMLElement>(
        'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !node.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    node.addEventListener("keydown", onKeyDown);
    return () => node.removeEventListener("keydown", onKeyDown);
  }, [hidden, fading]);

  const handleVerify = () => {
    setLoading(true);
    // Attend 2 frames pour que le spinner s'affiche avant le fondu
    requestAnimationFrame(() => requestAnimationFrame(verify));
  };

  if (hidden) return <>{children}</>;

  return (
    <>
      {children}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center px-4 overflow-y-auto"
        style={{
          background:
            "radial-gradient(ellipse at 50% 35%, rgba(245,184,0,0.12), transparent 60%), radial-gradient(ellipse at 85% 10%, rgba(224,161,0,0.10), transparent 40%), #0A0A0A",
          opacity: fading ? 0 : 1,
          transition: "opacity 300ms ease",
          pointerEvents: fading ? "none" : "auto",
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Age verification"
          className="w-full max-w-[520px] rounded-[20px] px-4 md:px-9 py-5 md:py-9 text-center border border-[#F5B800]"
          style={{
            background: "rgba(15,15,15,0.82)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            boxShadow: "0 0 30px rgba(245,184,0,0.35)",
          }}
        >
          {/* Logo — la PHOTO du logo actuel (demande utilisatrice, pas le texte du cahier) */}
          <div className="flex flex-col items-center">
            {/* Trait doré supérieur */}
            <div className="w-24 h-px bg-gradient-to-r from-transparent via-[#F5B800] to-transparent mb-4" />
            <img
              src="/images/logo-vapor-lane.jpg"
              alt="Vapor Lane"
              className="h-10 md:h-12 w-auto object-contain"
            />
            {/* Trait doré inférieur */}
            <div className="w-24 h-px bg-gradient-to-r from-transparent via-[#F5B800] to-transparent mt-4" />
          </div>

          {/* Cercle 18+ — 140px mobile / 200px desktop (cahier des charges) */}
          <div
            className="mx-auto flex items-center justify-center rounded-full border w-[140px] h-[140px] md:w-[200px] md:h-[200px]"
            style={{
              borderWidth: "6px",
              borderColor: "rgba(245,184,0,0.9)",
              boxShadow: "0 0 24px rgba(245,184,0,0.5)",
            }}
          >
            <span
              className="text-white font-extrabold select-none"
              style={{
                fontSize: "52px",
                lineHeight: 1,
                letterSpacing: "0.02em",
                textShadow: "0 2px 12px rgba(245,184,0,0.45)",
              }}
            >
              18+
            </span>
          </div>

          {/* Titre */}
          <h1
            className="uppercase font-extrabold"
            style={{
              marginTop: "18px",
              fontSize: "36px",
              lineHeight: 1.1,
              letterSpacing: "0.03em",
              background: "linear-gradient(180deg, #FFD54A, #E0A100)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
              filter: "drop-shadow(0 2px 10px rgba(245,184,0,0.35))",
            }}
          >
            Adults Only
          </h1>

          {/* Description */}
          <p
            className="mx-auto"
            style={{
              marginTop: "12px",
              fontSize: "14px",
              color: "#CFCFCF",
              lineHeight: 1.5,
              fontWeight: 400,
              maxWidth: "400px",
            }}
          >
            This website contains nicotine and vaping products that are restricted
            to adults aged 18 and over.
          </p>

          {/* Ligne de livraison */}
          <p
            className="mx-auto"
            style={{
              marginTop: "8px",
              fontSize: "14px",
              color: "#F5B800",
              fontWeight: 600,
              lineHeight: 1.4,
              maxWidth: "440px",
            }}
          >
            🛵 Local courier delivery, usually 30 min–2hrs — or via Australia Post.
          </p>

          {/* Question */}
          <p
            style={{
              marginTop: "12px",
              fontSize: "18px",
              color: "#FFFFFF",
              fontWeight: 600,
              lineHeight: 1.25,
            }}
          >
            Are you 18 years or older?
          </p>

          {/* Boutons : côte à côte en desktop (cahier), empilés en mobile pour
              tenir sur 375×667 */}
          <div
            className="mx-auto flex w-full gap-3 flex-col md:flex-row"
            style={{
              marginTop: "14px",
              maxWidth: "440px",
            }}
          >
            <button
              onClick={handleVerify}
              disabled={loading}
              style={{
                width: "100%",
                height: "52px",
                borderRadius: "12px",
                backgroundColor: loading ? "#8A7400" : undefined,
                backgroundImage: loading
                  ? undefined
                  : "linear-gradient(180deg, #FFD54A, #E0A100)",
                color: "#0B0B0F",
                fontSize: "15px",
                fontWeight: 700,
                border: "none",
                cursor: loading ? "default" : "pointer",
                letterSpacing: "-0.01em",
                transition: "opacity 150ms ease",
                boxShadow: loading
                  ? "none"
                  : "0 0 18px rgba(245,184,0,0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
              }}
            >
              {loading ? (
                <>
                  <Loader2
                    className="animate-spin"
                    style={{ width: "16px", height: "16px" }}
                  />
                  Loading website...
                </>
              ) : (
                <>✓ I&apos;m 18 or older</>
              )}
            </button>

            <button
              onClick={() => {
                window.location.href = "https://www.google.com";
              }}
              disabled={loading}
              style={{
                width: "100%",
                height: "52px",
                borderRadius: "12px",
                backgroundColor: "transparent",
                color: "#FFFFFF",
                fontSize: "15px",
                fontWeight: 600,
                border: "1.5px solid #FFFFFF",
                cursor: loading ? "default" : "pointer",
                letterSpacing: "-0.01em",
              }}
            >
              ✕ I&apos;m under 18
            </button>
          </div>

          {/* Avertissement */}
          <p
            className="mx-auto"
            style={{
              marginTop: "12px",
              fontSize: "13px",
              color: "#CFCFCF",
              lineHeight: 1.5,
              fontWeight: 400,
              maxWidth: "400px",
            }}
          >
            ⚠ Under 18s are not permitted to access this site or purchase any
            products.
          </p>
        </div>
      </div>
    </>
  );
}