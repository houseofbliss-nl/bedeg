import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { loadBrandProducts, formatPrice } from "@/lib/data";
import { useQuery } from "@tanstack/react-query";
import type { BrandData, BrandSeries } from "@/lib/types";

export const Route = createFileRoute("/brands/$slug")({
  component: BrandPage,
});

function BrandPage() {
  const { slug } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["brand-products"],
    queryFn: loadBrandProducts,
  });
  const brand = useMemo(
    () => data?.brands.find((b) => b.slug === slug) ?? null,
    [data, slug],
  );

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10 text-[#9CA3AF] text-sm">Loading…</div>
    );
  }
  if (!brand) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#F4F4F5]">Brand not found</h1>
        <Link to="/brands" className="mt-4 inline-block text-[#FFC72C] underline">
          Browse all vape brands
        </Link>
      </div>
    );
  }
  return <BrandDetail brand={brand} />;
}

function BrandDetail({ brand }: { brand: BrandData }) {
  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 space-y-6">
      {/* Breadcrumb */}
      <nav className="text-xs text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <Link to="/brands" className="text-[#FFC72C] hover:underline">Brands</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <span>{brand.label}</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-[28px] md:text-4xl font-extrabold text-[#F4F4F5]">
          {brand.label}
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] max-w-3xl leading-relaxed">
          {brand.intro}
        </p>
        <p className="text-xs text-[#71717A]">
          {brand.deviceCount} {brand.deviceCount === 1 ? "device" : "devices"} in stock ·
          Fast courier delivery across Australia
        </p>
      </header>

      {/* Device range table */}
      {brand.series.length > 0 && (
        <section className="rounded-2xl bg-[#1C1C24] p-4 md:p-6">
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">
            {brand.label} device range
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[560px]">
              <thead>
                <tr className="text-left text-[#71717A] text-xs uppercase tracking-widest border-b border-[#26262E]">
                  <th className="py-2 pr-4">Series</th>
                  <th className="py-2 pr-4">Puffs</th>
                  <th className="py-2 pr-4">Price</th>
                  <th className="py-2 pr-4">Value</th>
                  <th className="py-2">Rechargeable</th>
                </tr>
              </thead>
              <tbody>
                {brand.series.map((s: BrandSeries) => (
                  <tr key={s.name} className="border-b border-[#F5F5F5] last:border-0">
                    <td className="py-3 pr-4 font-semibold text-[#F4F4F5]">{s.name}</td>
                    <td className="py-3 pr-4 text-[#9CA3AF]">
                      {s.puffs != null ? `${s.puffs.toLocaleString("en-AU")} puffs` : "—"}
                    </td>
                    <td className="py-3 pr-4 text-[#F4F4F5]">
                      {s.price != null ? formatPrice(s.price) : "—"}
                    </td>
                    <td className="py-3 pr-4 text-[#FFC72C]">
                      {s.per1000 != null ? `A$${s.per1000.toFixed(2)} / 1000 puffs` : "—"}
                    </td>
                    <td className="py-3 text-[#9CA3AF]">{s.rechargeable ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Products grid */}
      {brand.products.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">
            {brand.label} products at Vapor Lane
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {brand.products.map((p) => (
              <Link
                key={p.id}
                to="/product/$id"
                params={{ id: p.id }}
                className="group rounded-xl bg-[#1C1C24] p-3 hover:bg-[#26262E] transition-colors"
              >
                {p.thumb && (
                  <img
                    src={p.thumb}
                    alt={p.name}
                    loading="lazy"
                    className="h-28 md:h-36 w-full object-contain"
                  />
                )}
                <p className="mt-2 text-[13px] text-[#F4F4F5] line-clamp-2 group-hover:text-[#FFC72C]">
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

      {/* FAQ */}
      {brand.faq.length > 0 && (
        <section className="rounded-2xl bg-[#1C1C24] p-4 md:p-6">
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">
            Frequently asked questions
          </h2>
          <div className="space-y-4">
            {brand.faq.map((f) => (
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
          All vape brands at Vapor Lane
        </Link>
      </p>
    </div>
  );
}