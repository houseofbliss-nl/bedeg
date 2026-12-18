import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronRight, MessageCircle } from "lucide-react";
import { loadInstitutional } from "@/lib/data";
import { useQuery } from "@tanstack/react-query";
import type { InstPage } from "@/lib/types";
import { openChat } from "@/lib/chat";

/** Rendu d'une page institutionnelle (About/Delivery/Returns/Contact). */
export function useInstitutionalPage(slug: string) {
  const { data, isLoading } = useQuery({
    queryKey: ["institutional"],
    queryFn: loadInstitutional,
  });
  const page = useMemo(
    () => data?.pages.find((p) => p.slug === slug) ?? null,
    [data, slug],
  );
  return { page, isLoading };
}

export function InstitutionalDetail({ page }: { page: InstPage }) {
  return (
    <div className="max-w-3xl mx-auto px-4 md:px-6 py-6 space-y-6">
      <nav className="text-xs text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <span>{page.label}</span>
      </nav>

      <header className="space-y-3">
        <h1 className="text-[28px] md:text-4xl font-extrabold text-[#F4F4F5]">
          {page.h1}
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] leading-relaxed">
          {page.intro}
        </p>
        {page.slug === "contact" && (
          <button
            type="button"
            onClick={openChat}
            className="inline-flex items-center gap-2 text-sm text-[#FFC72C] font-semibold hover:opacity-80 transition-opacity"
          >
            <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
            Start live chat
          </button>
        )}
      </header>

      {(page.sections ?? []).map((s) => (
        <section key={s.heading}>
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-2">{s.heading}</h2>
          <p className="text-sm text-[#9CA3AF] leading-relaxed">{s.body}</p>
        </section>
      ))}

      {(page.faq ?? []).length > 0 && (
        <section className="rounded-2xl bg-[#1C1C24] p-4 md:p-6">
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">
            Frequently asked questions
          </h2>
          <div className="space-y-4">
            {page.faq!.map((f) => (
              <div key={f.q}>
                <h3 className="text-sm font-semibold text-[#F4F4F5]">{f.q}</h3>
                <p className="mt-1 text-sm text-[#9CA3AF] leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}