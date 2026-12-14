import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { loadCityPages, loadTrendingProducts, formatPrice } from "@/lib/data";
import { useQuery } from "@tanstack/react-query";
import type { CityData } from "@/lib/types";

export const Route = createFileRoute("/vape-shop/$slug")({
  component: VapeShopPage,
});

function VapeShopPage() {
  const { slug } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["city-pages"],
    queryFn: loadCityPages,
  });
  const city = useMemo(
    () => data?.cities.find((c) => c.slug === slug) ?? null,
    [data, slug],
  );
  const { data: popular } = useQuery({
    queryKey: ["trending"],
    queryFn: loadTrendingProducts,
  });

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10 text-[#9CA3AF] text-sm">Loading…</div>
    );
  }
  if (!city) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#F4F4F5]">Location not found</h1>
        <Link to="/" className="mt-4 inline-block text-[#FFC72C] underline">
          Vapor Lane home
        </Link>
      </div>
    );
  }
  return <CityDetail city={city} popular={(popular ?? []).slice(0, 8)} />;
}

function CityDetail({ city, popular }: { city: CityData; popular: { id: string; name: string; price_aud: number | null }[] }) {
  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-6 space-y-6">
      <nav className="text-xs text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <span>Vape Shop {city.city}</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-[28px] md:text-4xl font-extrabold text-[#F4F4F5]">
          Vape Shop in {city.city}, {city.state}
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] max-w-3xl leading-relaxed">
          {city.intro}
        </p>
        {city.address && (
          <p className="text-xs text-[#71717A]">
            Local hub · {city.address}
          </p>
        )}
      </header>

      {popular.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">
            Popular products in {city.city}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {popular.map((p) => (
              <Link
                key={p.id}
                to="/product/$id"
                params={{ id: p.id }}
                className="group rounded-xl bg-[#1C1C24] p-3 hover:bg-[#26262E] transition-colors"
              >
                <p className="text-[13px] text-[#F4F4F5] line-clamp-2 group-hover:text-[#FFC72C]">
                  {p.name}
                </p>
                {p.price_aud != null && (
                  <p className="mt-1 text-sm font-semibold text-[#FFC72C]">
                    {formatPrice(p.price_aud)}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {city.nearby.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">Vape delivery nearby</h2>
          <div className="flex flex-wrap gap-2">
            {city.nearby.map((n) => (
              <Link
                key={n.slug}
                to="/vape-shop/$slug"
                params={{ slug: n.slug }}
                className="px-4 py-2 rounded-lg bg-[#1C1C24] text-sm text-[#F4F4F5] hover:bg-[#26262E] hover:text-[#FFC72C] transition-colors"
              >
                Vape shop {n.city}
              </Link>
            ))}
          </div>
        </section>
      )}

      {city.faq.length > 0 && (
        <section className="rounded-2xl bg-[#1C1C24] p-4 md:p-6">
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">
            Frequently asked questions
          </h2>
          <div className="space-y-4">
            {city.faq.map((f) => (
              <div key={f.q}>
                <h3 className="text-sm font-semibold text-[#F4F4F5]">{f.q}</h3>
                <p className="mt-1 text-sm text-[#9CA3AF] leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <p>
        <Link to="/brands" className="text-sm text-[#FFC72C] underline">
          Vape brands in Australia
        </Link>
      </p>
    </div>
  );
}