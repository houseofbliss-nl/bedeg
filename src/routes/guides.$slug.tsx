import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { loadGuides } from "@/lib/data";
import { GuideDetail } from "@/components/GuideDetail";

export const Route = createFileRoute("/guides/$slug")({
  component: GuidePage,
});

function GuidePage() {
  const { slug } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["guides"],
    queryFn: loadGuides,
  });
  const guide = useMemo(
    () => data?.guides.find((g) => g.slug === slug) ?? null,
    [data, slug],
  );

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 text-[#9CA3AF] text-sm">Loading…</div>
    );
  }
  if (!guide) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#F4F4F5]">Guide not found</h1>
        <Link to="/guides" className="mt-4 inline-block text-[#FFC72C] underline">
          Browse all vape guides
        </Link>
      </div>
    );
  }
  return <GuideDetail guide={guide} />;
}