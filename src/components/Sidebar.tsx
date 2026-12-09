import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Minus, Send, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMyList } from "@/lib/storage";
import { TELEGRAM_HANDLE, buildTelegramUrl, buildTelegramMessage } from "@/lib/telegram";
import {
  MORE_NAV,
  VAPE_STORE_NAV,
  type NavBranch,
  type NavItem,
  type NavLeaf,
} from "@/lib/shopNav";

/*
 * Tiroir de navigation façon auvaper (relevé à la source 09/12).
 * Accordéon 100 % texte : sous-menus imbriqués qui s'ouvrent/ferment inline,
 * titres gras uppercase, icône chevron (↓ fermé / − ouvert), aucun visuel.
 * Structure = MÊME source que le header (shopNav.ts) : groupe VAPE STORE
 * (types d'appareils) puis MORE PRODUCTS (rayons dérivés), jamais le libellé
 * racine en double. Tête = logo + fermeture, pied = contact Telegram.
 */

const navBranch = (item: NavItem): item is NavBranch =>
  "children" in item && item.children.length > 0;

/** Lien d'une feuille de nav — construit depuis les slugs réels. */
function leafLink(item: NavLeaf) {
  return {
    to: "/products/$category" as const,
    params: { category: item.to.replace(/^\/products\//, "") },
    search: item.search ?? {},
  };
}

function NavRow({
  item,
  depth,
  onClose,
}: {
  item: NavItem;
  depth: number;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(false);
  const hasChildren = navBranch(item);
  const pad = depth === 0 ? "px-5" : "pl-[35px] pr-5";

  if (!hasChildren) {
    const link = leafLink(item);
    return (
      <li>
        <Link
          to={link.to}
          params={link.params}
          search={link.search}
          onClick={onClose}
          className={`flex items-center justify-between py-3 ${pad} hover:bg-[#2A2A33] transition-colors`}
        >
          <span className="font-medium capitalize text-[#F4F4F5] text-[15px]">
            {item.label}
          </span>
        </Link>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between py-3 ${pad} hover:bg-[#2A2A33] transition-colors`}
      >
        <span className="uppercase tracking-[0.04em] text-[#F4F4F5] text-[15px] font-semibold">
          {item.label}
        </span>
        {open ? (
          <Minus className="h-4 w-4 text-[#FFC72C]" strokeWidth={1.75} />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#FFC72C]" strokeWidth={1.75} />
        )}
      </button>
      {open && (
        <ul className="space-y-0.5">
          {item.children.map((child) => (
            <NavRow key={child.label} item={child} depth={depth + 1} onClose={onClose} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function Sidebar({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { items } = useMyList();
  const listCount = items.reduce((s, i) => s + i.quantity, 0);

  const close = () => onOpenChange(false);

  // Groupes façon auvaper — MÊME source que le header (shopNav.ts).
  const navGroups: { title: string; items: NavItem[] }[] = [
    { title: "Vape Store", items: VAPE_STORE_NAV },
    { title: "More Products", items: MORE_NAV },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[300px] sm:w-[340px] p-0 bg-[#14141A] border-r-0 flex flex-col [&>button]:hidden"
      >
        {/* Tête : logo + fermeture */}
        <SheetHeader className="px-5 pt-5 pb-4 border-b border-[#26262E]">
          <SheetTitle asChild>
            <div className="flex items-center justify-between">
              <Link to="/" onClick={close} aria-label="Vapor Lane">
                <img
                  src="/images/logo-vapor-lane.jpg"
                  alt="Vapor Lane"
                  className="h-8 w-auto"
                />
              </Link>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="p-1.5 text-[#F4F4F5] hover:opacity-70"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </SheetTitle>
        </SheetHeader>

        {/* Navigation accordéon nour l'ensemble des catégories et sous-catégories */}
        <nav className="flex-1 overflow-y-auto py-3">
          <ul className="space-y-0.5">
            {/* Accueil */}
            <li>
              <Link
                to="/"
                onClick={close}
                className="flex items-center justify-between px-5 py-3 hover:bg-[#2A2A33] transition-colors"
              >
                <span className="text-[15px] font-bold uppercase tracking-[0.04em] text-[#F4F4F5]">
                  Home
                </span>
              </Link>
            </li>

            {/* Groupes façon auvaper : VAPE STORE / MORE PRODUCTS */}
            {navGroups.map((g) => (
              <li key={g.title}>
                <p className="px-5 pt-3 pb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#9CA3AF]">
                  {g.title}
                </p>
                <ul className="space-y-0.5">
                  {g.items.map((item) => (
                    <NavRow key={item.label} item={item} depth={0} onClose={close} />
                  ))}
                </ul>
              </li>
            ))}

            {/* Mon panier */}
            <li>
              <Link
                to="/my-list"
                onClick={close}
                className="flex items-center justify-between px-5 py-3 hover:bg-[#2A2A33] transition-colors"
              >
                <span className="text-[15px] font-bold uppercase tracking-[0.04em] text-[#F4F4F5]">
                  My Cart
                </span>
                {listCount > 0 && (
                  <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#FFC72C] text-[#0B0B0F] text-[11px] font-semibold flex items-center justify-center">
                    {listCount}
                  </span>
                )}
              </Link>
            </li>
          </ul>
        </nav>

        {/* Pied : contact Telegram */}
        <div className="border-t border-[#26262E] px-4 py-4">
          <a
            href={buildTelegramUrl(buildTelegramMessage([]), TELEGRAM_HANDLE)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-4 bg-[#1C1C24]"
          >
            <div className="h-10 w-10 rounded-full bg-[#FFC72C] flex items-center justify-center text-[#0B0B0F] shrink-0">
              <Send className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-[#9CA3AF]">Contact us on</p>
              <p className="text-sm font-bold leading-tight text-[#F4F4F5]">Telegram</p>
              <p className="text-[11px] text-[#9CA3AF]">We reply fast 24/7</p>
            </div>
          </a>
        </div>
      </SheetContent>
    </Sheet>
  );
}