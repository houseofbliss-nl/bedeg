import { createFileRoute } from "@tanstack/react-router";
import { Hero } from "@/components/Hero";
import { CategoryCarousel } from "@/components/CategoryCarousel";
import { BulkBuyBanner } from "@/components/BulkBuyBanner";
import { BrandCarousel } from "@/components/BrandCarousel";
import { PromoBanner } from "@/components/PromoBanner";
import { TrendingProducts } from "@/components/TrendingProducts";
import { ScrollingTicker } from "@/components/ScrollingTicker";
import { Reassurance } from "@/components/Reassurance";
import { ReviewsSection } from "@/components/ReviewsSection";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vapor Lane — Premium Vape Catalogue" },
      { name: "description", content: "Browse our curated catalogue and order via our live chat." },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <div className="space-y-10">
      <Hero />
      <div className="max-w-7xl mx-auto w-full space-y-10">
        <CategoryCarousel />
        <BulkBuyBanner />
        <BrandCarousel />
        <PromoBanner />
        <TrendingProducts />
      </div>
      <ReviewsSection />
      <ScrollingTicker />
      <Reassurance />
    </div>
  );
}
