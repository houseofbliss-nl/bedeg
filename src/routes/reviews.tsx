import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, BadgeCheck } from "lucide-react";
import { loadReviews } from "@/lib/data";
import { ReviewCard, Stars } from "@/components/ReviewsSection";

export const Route = createFileRoute("/reviews")({
  component: ReviewsPage,
});

function ReviewsPage() {
  const { data } = useQuery({
    queryKey: ["reviews"],
    queryFn: loadReviews,
  });
  const reviews = data ?? [];
  const avg = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-6">
      <nav className="text-xs text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <span>Customer Reviews</span>
      </nav>

      <header className="space-y-2">
        <h1 className="text-[28px] md:text-4xl font-extrabold text-[#F4F4F5]">
          What Others Say About Us
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] max-w-3xl leading-relaxed">
          Real feedback from customers who ordered vapes and e-liquids through
          the Vapor Lane site — fast courier delivery, authentic products and
          support that actually replies.
        </p>
      </header>

      {/* Bandeau score */}
      <div className="flex items-center gap-4 rounded-2xl bg-[#1C1C24] border border-[#26262E] p-5">
        <span className="text-4xl md:text-5xl font-extrabold text-[#FFC72C]">
          {avg.toFixed(1)}
        </span>
        <div className="space-y-1">
          <Stars rating={Math.round(avg)} className="h-5 w-5" />
          <p className="text-xs text-[#9CA3AF]">
            based on {reviews.length} customer reviews
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-xs text-[#3B82F6]">
          <BadgeCheck className="h-4 w-4" />
          <span>Customer reviews · verified</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reviews.map((r) => (
          <ReviewCard key={r.name} r={r} />
        ))}
      </div>

      <p className="text-sm text-[#9CA3AF] max-w-3xl">
        Order in under two minutes through the live chat on the site, and pay by
        card, PayID, bank transfer or crypto (15% off with crypto). Minimum
        order A$100.
      </p>
    </div>
  );
}