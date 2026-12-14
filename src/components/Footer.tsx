import { Mail } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { buildTelegramUrl, TELEGRAM_HANDLE } from "@/lib/telegram";

/*
 * Footer façon auvaper — transposé de la source (06/12, homepage, <footer
 * class="footer section-footer-padding color-scheme-3 footer_content_left">) :
 *  - contenu centré `page-width`, padding 60px desktop / 16px mobile.
 *  - grille 3 colonnes (`footer__blocks-wrapper grid grid-cols-3`) :
 *    Contact US / Sign up and save (texte + champ email + bouton mail) / WARNING.
 *  - ligne légale (`footer__content-bottom`) : Terms | Privacy | Shipping | Return.
 *  - copyright © <année> MARQUE.
 * Contenu 100 % véridique (canal réel = Telegram @Storea420, pas de numéros
 * inventés) ; orange auvaper → or #FFC72C.
 */

/** Ouvrir Telegram avec un message pré-rempli (canal réel de commande/support). */
const tgLink = (text: string) => buildTelegramUrl(text, TELEGRAM_HANDLE);

export function Footer() {
  return (
    <footer
      className="w-full bg-[#0B0B0F]"
      style={{ borderTop: "1px solid #26262E", paddingBottom: "40px" }}
    >
      <div
        className="mx-auto w-full px-4 md:px-[60px] py-8 md:py-[30px] max-w-[1200px]"
      >
        {/* ── Grille 3 colonnes — façon footer__blocks-wrapper grid-cols-3 ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
          {/* 1. Contact US */}
          <div>
            <h3 className="text-[15px] font-bold text-[#FFC72C] uppercase tracking-[0.08em] pb-2">
              Contact Us
            </h3>
            <ul className="space-y-1.5 text-[13px] text-[#9CA3AF] leading-relaxed">
              <li>
                <a
                  href={tgLink("Hi! I have a question about Vapor Lane.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FFC72C] transition-colors"
                >
                  Telegram: @{TELEGRAM_HANDLE}
                </a>
              </li>
              <li>Live chat — we reply 24/7.</li>
              <li>
                <Link
                  to="/track"
                  className="hover:text-[#FFC72C] transition-colors"
                >
                  Track your order
                </Link>
              </li>
              <li>
                <Link
                  to="/brands"
                  className="hover:text-[#FFC72C] transition-colors"
                >
                  Vape brands
                </Link>
              </li>
              <li>
                <Link
                  to="/guides"
                  className="hover:text-[#FFC72C] transition-colors"
                >
                  Vape guides
                </Link>
              </li>
              <li>Courier delivery 30 min–2 hrs, or Australia Post.</li>
            </ul>
            <p className="text-[12px] text-[#9CA3AF] pt-3">Delivery locations:</p>
            <ul className="space-y-1 text-[12px] text-[#9CA3AF] pt-1 leading-relaxed">
              {[
                ["Sydney", "sydney"],
                ["Melbourne", "melbourne"],
                ["Brisbane", "brisbane"],
                ["Perth", "perth"],
                ["Adelaide", "adelaide"],
                ["Canberra", "canberra"],
                ["Gold Coast", "gold-coast"],
                ["Hobart", "hobart"],
                ["Darwin", "darwin"],
              ].map(([label, slug]) => (
                <li key={slug}>
                  <Link
                    to="/vape-shop/$slug"
                    params={{ slug }}
                    className="hover:text-[#FFC72C] transition-colors"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 2. Sign up and save — newsletter (champ email + bouton mail) */}
          <div>
            <h3 className="text-[15px] font-bold text-[#FFC72C] uppercase tracking-[0.08em] pb-2">
              Sign up and save
            </h3>
            <p className="text-[12px] text-[#9CA3AF] leading-relaxed pb-3">
              Subscribe for exclusive offers on the most popular vape brands,
              free giveaways, and one-time deals.
            </p>
            <div className="flex items-center gap-2">
              <div className="flex items-center border border-[#3A3A44] bg-[#14141A] h-11 flex-1 min-w-0">
                <label
                  htmlFor="footer-newsletter-email"
                  className="text-[12px] px-3 text-[#9CA3AF]"
                >
                  Enter your email
                </label>
                <input
                  id="footer-newsletter-email"
                  type="email"
                  placeholder="name@email.com"
                  className="w-full flex-1 px-2 text-[13px] text-[#F4F4F5] bg-transparent outline-none"
                />
              </div>
              <a
                href={tgLink("Hi! I'd like to sign up for the Vapor Lane newsletter and get exclusive offers.")}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Subscribe"
                className="shrink-0 inline-flex h-11 items-center justify-center gap-2 bg-[#FFC72C] text-[#0B0B0F] px-4 text-[13px] font-semibold hover:opacity-90 transition-opacity"
              >
                <Mail className="h-4 w-4" strokeWidth={2} />
                Subscribe
              </a>
            </div>
          </div>

          {/* 3. WARNING */}
          <div>
            <h3 className="text-[15px] font-bold text-[#FFC72C] uppercase tracking-[0.08em] pb-2">
              WARNING:
            </h3>
            <p className="text-[12px] text-[#9CA3AF] leading-relaxed">
              E-cigarette products can expose you to chemicals, including
              nicotine, which are addictive. Adult consumers only — 18+.
              Please pay attention to your local e-cigarette laws and policies.
            </p>
          </div>
        </div>

        {/* ── Ligne légale + copyright — façon footer__content-bottom ── */}
        <div
          className="mt-9 md:mt-11 flex flex-col md:flex-row items-center justify-between gap-3"
          style={{ borderTop: "1px solid #26262E", paddingTop: "20px" }}
        >
          <nav className="flex items-center gap-2 text-[12px] text-[#9CA3AF]">
            {[
              { label: "About Us", to: "/about" },
              { label: "Delivery", to: "/delivery" },
              { label: "Returns", to: "/returns" },
              { label: "Contact", to: "/contact" },
            ].map((l) => (
              <Link
                key={l.label}
                to={l.to}
                className="hover:text-[#FFC72C] transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <p className="text-[12px] text-[#71717A]">
            © 2026 Vapor Lane. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}