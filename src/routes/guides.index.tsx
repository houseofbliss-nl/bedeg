import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { loadGuides } from "@/lib/data";

export const Route = createFileRoute("/guides/")({
  component: GuidesIndex,
});

function GuidesIndex() {
  const { data, isLoading } = useQuery({
    queryKey: ["guides"],
    queryFn: loadGuides,
  });
  const guides = data?.guides ?? [];

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-6 space-y-6">
      <nav className="text-xs text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <span>Vape Guides</span>
      </nav>

      <header className="space-y-2">
        <h1 className="text-[28px] md:text-4xl font-extrabold text-[#F4F4F5]">
          Vape Guides
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] leading-relaxed">
          Practical answers to the questions Australian vapers ask most — puff
          counts, charging, spotting fakes and picking the right flavour. Written
          by the Vapor Lane team from real experience selling vapes across Australia.
        </p>
      </header>

      {isLoading ? (
        <p className="text-sm text-[#9CA3AF]">Loading…</p>
      ) : (
        <div className="space-y-4">
          {guides.map((g) => (
            <Link
              key={g.slug}
              to="/guides/$slug"
              params={{ slug: g.slug }}
              className="block rounded-2xl bg-[#1C1C24] border border-[#26262E] p-4 md:p-5 hover:border-[#FFC72C] transition-colors"
            >
              <p className="text-xs text-[#71717A]">{g.category} · {g.date}</p>
              <h2 className="mt-1 text-lg font-bold text-[#F4F4F5] group-hover:text-[#FFC72C]">
                {g.title}
              </h2>
              <p className="mt-1 text-sm text-[#9CA3AF] leading-relaxed line-clamp-2">
                {g.intro}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}