import { createFileRoute, Link } from "@tanstack/react-router";
import { useInstitutionalPage, InstitutionalDetail } from "@/components/InstitutionalDetail";

export const Route = createFileRoute("/delivery")({
  component: Delivery,
});

function Delivery() {
  const { page, isLoading } = useInstitutionalPage("delivery");
  if (isLoading) {
    return <div className="max-w-3xl mx-auto px-4 py-10 text-[#9CA3AF] text-sm">Loading…</div>;
  }
  if (!page) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#F4F4F5]">Page not found</h1>
        <Link to="/" className="mt-4 inline-block text-[#FFC72C] underline">Back to home</Link>
      </div>
    );
  }
  return <InstitutionalDetail page={page} />;
}