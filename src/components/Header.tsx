import { Link } from "@tanstack/react-router";
import { Search, ShoppingCart, Send, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { useMyList } from "@/lib/storage";
import { Sidebar } from "./Sidebar";
import { SearchDialog } from "./SearchDialog";
import { TELEGRAM_HANDLE, buildTelegramUrl, buildTelegramMessage } from "@/lib/telegram";
import {
  BRAND_SPACES,
  MORE_NAV,
  VAPE_STORE_NAV,
  type NavBranch,
  type NavItem,
} from "@/lib/shopNav";

const GOLD = "#FFC72C";
const DARK = "#0B0B0F";

/* NavItem avec brasse — helper pour les enfants d'un élément (si branche). */
function navBranch(item: NavItem): item is NavBranch {
  return "children" in item && item.children.length > 0;
}

/*
 * Contenu du header : 100 % à nous (décisions du cahier des charges).
 * La disposition reprend celle d'auvaper relevée à la source (06/12) :
 * bande d'annonce sombre en haut, barre accent (or) avec logo centré +
 * icônes à droite, ligne de menu centrée en dessous.
 * Schéma des items façon auvaper : VAPE STORE (types d'appareils) /
 * MORE PRODUCTS (rayons dérivés) / BRAND SPACES (marques) / WHY CHOOSE US.
 * Les libellés et destinations viennent de src/lib/shopNav.ts (liens TOUJOURS
 * construits depuis les slugs réels — jamais depuis un label affiché).
 */
const ANNOUNCEMENTS = [
  "Live chat — we reply 24/7",
  "Courier delivery 30 min–2 hrs across Australia",
  "Pay with crypto and get -15% off",
];

export function Header() {
  const { items } = useMyList();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [announceIdx, setAnnounceIdx] = useState(0);
  const count = items.reduce((s, i) => s + i.quantity, 0);

  useEffect(() => {
    const t = setInterval(
      () => setAnnounceIdx((x) => (x + 1) % ANNOUNCEMENTS.length),
      4000,
    );
    return () => clearInterval(t);
  }, []);

  const telegramHref = buildTelegramUrl(buildTelegramMessage([]), TELEGRAM_HANDLE);

  return (
    <>
      {/* ── Bande d'annonce (sombre, défilante) ── */}
      <div className="bg-[#17171B] text-[#F4F4F5] text-center border-b border-[#26262E]">
        <div className="relative h-8 md:h-9 overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center px-4">
            <p
              key={announceIdx}
              className="vl-announce-enter text-[13px] md:text-[15px] font-bold tracking-[0.01em] text-[#EDE1FF]"
            >
              {ANNOUNCEMENTS[announceIdx]}
            </p>
          </div>
        </div>
      </div>

      {/* ── Barre accent (or) : logo centré + icônes ── */}
      <header className="sticky top-0 z-40 shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
        <div
          className="grid grid-cols-[auto_1fr] md:grid-cols-[1fr_auto_1fr] items-center px-4 md:px-6"
          style={{ backgroundColor: GOLD, color: DARK }}
        >
          {/* Logo — centré sur desktop, à gauche sur mobile.
              Image sur fond noir opaque : intégrée dans un badge noir arrondi
              posé sur la barre or, pour que son fond se fonde proprement. */}
          <Link
            to="/"
            aria-label="Vapor Lane — home"
            className="col-start-1 md:col-start-2 justify-self-start md:justify-self-center py-3 md:py-3.5"
          >
            <span className="inline-flex items-center bg-[#0B0B0F] rounded-md md:rounded-lg px-2 md:px-3 lg:px-4 py-1">
              <img
                src="/images/logo-vapor-lane.jpg"
                alt="Vapor Lane"
                className="h-10 md:h-12 lg:h-14 w-auto object-contain"
              />
            </span>
          </Link>

          {/* Icônes — à droite */}
          <div className="col-start-2 md:col-start-3 justify-self-end flex items-center gap-0.5 md:gap-2">
            {/* Recherche (desktop) */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="hidden md:flex p-2 text-[#0B0B0F] hover:opacity-70 transition-opacity"
            >
              <Search className="h-5 w-5" strokeWidth={1.75} />
            </button>

            {/* Panier / My Cart */}
            <Link
              to="/my-list"
              aria-label="My Cart"
              className="relative p-2 flex items-center justify-center text-[#0B0B0F] hover:opacity-70 transition-opacity"
            >
              <ShoppingCart className="h-5 w-5" strokeWidth={1.75} />
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0B0B0F] text-[#FFC72C] text-[11px] font-semibold flex items-center justify-center">
                  {count}
                </span>
              )}
            </Link>

            {/* Telegram (desktop) */}
            <a
              href={telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Telegram"
              className="hidden md:flex p-2 items-center justify-center text-[#0B0B0F] hover:opacity-70 transition-opacity"
            >
              <Send className="h-5 w-5" strokeWidth={1.75} />
            </a>

            {/* Burger (mobile) */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-2 text-[#0B0B0F] hover:opacity-70 transition-opacity"
            >
              <Menu className="h-6 w-6" strokeWidth={1.75} />
            </button>
          </div>

          {/* ── Menu central (desktop) ── */}
          <nav className="col-span-2 md:col-span-3 hidden md:flex items-center justify-center border-t border-black/10 mt-1 pt-0.5 pb-1">
            <ul className="flex items-center">
              <li className="menu-item relative">
                <Link to="/" className="menu-link block px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.12em]">
                  Home
                </Link>
              </li>

              {/* VAPE STORE */}
              <li className="menu-item relative">
                <button
                  type="button"
                  className="menu-link flex items-center gap-1 px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.12em]"
                >
                  Vape Store
                  <span className="text-[10px]">▾</span>
                </button>
                <div className="menu-dropdown absolute left-1/2 -translate-x-1/2 top-full pt-2 w-max z-50">
                  <div className="bg-[#0B0B0F] border border-[#26262E] px-3 py-3 min-w-[560px] shadow-xl">
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                      {VAPE_STORE_NAV.map((item) => {
                        if (!navBranch(item)) {
                          return (
                            <Link
                              key={item.label}
                              to={item.to}
                              search={item.search}
                              className="px-4 py-2.5 text-sm text-[#E8E8EE] hover:bg-[#1C1C24] hover:text-[#FFC72C] transition-colors"
                            >
                              {item.label}
                            </Link>
                          );
                        }
                        return (
                          <div key={item.label} className="mb-2">
                            <Link
                              to={item.to}
                              search={item.search}
                              className="block px-4 py-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-[#FFC72C] hover:text-[#FFD966] transition-colors"
                            >
                              {item.label}
                            </Link>
                            <div className="ml-2 border-l border-[#26262E] pl-2">
                              {item.children.map((k) => (
                                <Link
                                  key={k.label}
                                  to={k.to}
                                  search={k.search}
                                  className="block px-3 py-1.5 text-[13px] text-[#E8E8EE] hover:bg-[#1C1C24] hover:text-[#FFC72C] transition-colors"
                                >
                                  {k.label}
                                </Link>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="col-span-2 border-t border-[#26262E] mt-1 pt-1">
                      <Link
                        to="/products/e-cigarettes"
                        className="block px-4 py-2.5 text-sm font-semibold text-[#FFC72C] hover:bg-[#1C1C24] transition-colors"
                      >
                        Browse all products →
                      </Link>
                    </div>
                  </div>
                </div>
              </li>

              {/* MORE PRODUCTS */}
              <li className="menu-item relative">
                <button
                  type="button"
                  className="menu-link flex items-center gap-1 px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.12em]"
                >
                  More Products
                  <span className="text-[10px]">▾</span>
                </button>
                <div className="menu-dropdown absolute left-1/2 -translate-x-1/2 top-full pt-2 w-max z-50">
                  <div className="bg-[#0B0B0F] border border-[#26262E] px-3 py-3 min-w-[440px] shadow-xl">
                    <div className="grid grid-cols-1 gap-x-6 gap-y-1">
                      {MORE_NAV.map((item) => {
                        if (!navBranch(item)) {
                          return (
                            <Link
                              key={item.label}
                              to={item.to}
                              search={item.search}
                              className="block px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.08em] text-[#FFC72C] hover:text-[#FFD966] transition-colors"
                            >
                              {item.label}
                            </Link>
                          );
                        }
                        return (
                          <div key={item.label} className="mb-2">
                            <Link
                              to={item.to}
                              search={item.search}
                              className="block px-4 py-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-[#FFC72C] hover:text-[#FFD966] transition-colors"
                            >
                              {item.label}
                            </Link>
                            <div className="ml-2 border-l border-[#26262E] pl-2">
                              {item.children.map((k) => (
                                <Link
                                  key={k.label}
                                  to={k.to}
                                  search={k.search}
                                  className="block px-3 py-1.5 text-[13px] text-[#E8E8EE] hover:bg-[#1C1C24] hover:text-[#FFC72C] transition-colors"
                                >
                                  {k.label}
                                </Link>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </li>

              {/* BRAND SPACES */}
              <li className="menu-item relative">
                <button
                  type="button"
                  className="menu-link flex items-center gap-1 px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.12em]"
                >
                  Brand Spaces
                  <span className="text-[10px]">▾</span>
                </button>
                <div className="menu-dropdown absolute left-1/2 -translate-x-1/2 top-full pt-2 w-max z-50">
                  <div className="bg-[#0B0B0F] border border-[#26262E] grid grid-cols-2 gap-x-4 px-4 py-3 min-w-[420px] shadow-xl">
                    {BRAND_SPACES.map((brand) => (
                      <Link
                        key={brand}
                        to={"/products/e-cigarettes"}
                        search={{ brand }}
                        className="px-3 py-2 text-sm text-[#E8E8EE] hover:bg-[#1C1C24] hover:text-[#FFC72C] transition-colors"
                      >
                        {brand}
                      </Link>
                    ))}
                  </div>
                </div>
              </li>

              <li className="menu-item relative">
                <a
                  href="#reasons"
                  className="menu-link block px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.12em]"
                >
                  Why Choose Us
                </a>
              </li>

              <li className="menu-item relative">
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="menu-link flex items-center gap-1.5 px-4 py-2.5 text-[13px] font-bold uppercase tracking-[0.12em]"
                >
                  <Send className="h-4 w-4" strokeWidth={1.75} />
                  Contact
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <Sidebar open={sidebarOpen} onOpenChange={setSidebarOpen} />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
