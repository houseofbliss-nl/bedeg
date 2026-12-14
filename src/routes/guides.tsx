import { createFileRoute, Outlet } from "@tanstack/react-router";

/**
 * Layout des guides (T7). IMPORTANT : rend `<Outlet/>` pour que les articles
 * enfants (guides.$slug) s'affichent — sans Outlet, l'URL change mais la page
 * reste vide (leçon VapeSpot).
 */
export const Route = createFileRoute("/guides")({
  component: GuidesLayout,
});

function GuidesLayout() {
  return <Outlet />;
}