import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { loadBrandProducts } from "@/lib/data";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/brands/")({
  component: BrandsHub,
});

function BrandsHub() {
  const { data, isLoading } = useQuery({
    queryKey: ["brand-products"],
    queryFn: loadBrandProducts,
  });
  const brands = useMemo(() => data?.brands ?? [], [data]);

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-10 text-[#9CA3AF] text-sm">Loading…</div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 space-y-6">
      <nav className="text-xs text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <span>Brands</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-[28px] md:text-4xl font-extrabold text-[#F4F4F5]">
          Vape Brands Australia — IGET, Alibarbar, Geek Bar &amp; More
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] max-w-3xl leading-relaxed">
          Explore the vape brands stocked at Vapor Lane — the disposables and
          devices Australian vapers trust. Fast courier delivery across Australia.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {brands.map((b) => (
          <Link
            key={b.slug}
            to="/brands/$slug"
            params={{ slug: b.slug }}
            className="group rounded-xl bg-[#1C1C24] p-4 hover:bg-[#26262E] transition-colors"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#F4F4F5] group-hover:text-[#FFC72C]">
                {b.label}
              </h2>
              <ChevronRight className="h-5 w-5 text-[#71717A] group-hover:text-[#FFC72C]" />
            </div>
            <p className="mt-1 text-sm text-[#9CA3AF]">
              {b.deviceCount} {b.deviceCount === 1 ? "device" : "devices"}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}