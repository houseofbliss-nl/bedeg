import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { Guide } from "@/lib/types";

/** Rendu d'un article de guide (T7) — parité SPA avec le seo-block prerender. */
export function GuideDetail({ guide }: { guide: Guide }) {
  return (
    <article className="max-w-3xl mx-auto px-4 md:px-6 py-6 space-y-6">
      <nav className="text-xs text-[#9CA3AF] flex items-center gap-1.5 flex-wrap">
        <Link to="/" className="text-[#FFC72C] hover:underline">Home</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <Link to="/guides" className="text-[#FFC72C] hover:underline">Vape Guides</Link>
        <ChevronRight className="h-3 w-3 text-[#71717A]" />
        <span>{guide.category}</span>
      </nav>

      <header className="space-y-3">
        <p className="text-xs text-[#71717A]">{guide.category} · {guide.date}</p>
        <h1 className="text-[26px] md:text-4xl font-extrabold text-[#F4F4F5] leading-tight">
          {guide.title}
        </h1>
        <p className="text-sm md:text-base text-[#9CA3AF] leading-relaxed">
          {guide.intro}
        </p>
      </header>

      {(guide.sections ?? []).map((s) => (
        <section key={s.heading}>
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-2">{s.heading}</h2>
          <p className="text-sm text-[#9CA3AF] leading-relaxed">{s.body}</p>
        </section>
      ))}

      {(guide.relatedProducts ?? []).length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-3">Related products</h2>
          <ul className="space-y-2">
            {guide.relatedProducts!.map((p) => (
              <li key={p.id}>
                <Link
                  to="/product/$id"
                  params={{ id: p.id }}
                  className="text-sm text-[#FFC72C] hover:underline"
                >
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(guide.faq ?? []).length > 0 && (
        <section className="rounded-2xl bg-[#1C1C24] p-4 md:p-6">
          <h2 className="text-lg font-bold text-[#F4F4F5] mb-4">
            Frequently asked questions
          </h2>
          <div className="space-y-4">
            {guide.faq!.map((f) => (
              <div key={f.q}>
                <h3 className="text-sm font-semibold text-[#F4F4F5]">{f.q}</h3>
                <p className="mt-1 text-sm text-[#9CA3AF] leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {(guide.links ?? []).length > 0 && (
        <p className="pt-2">
          {(guide.links ?? []).map((l, i) => (
            <Link
              key={l.to}
              to={l.to}
              className="text-sm text-[#FFC72C] font-semibold hover:underline mr-4"
            >
              {l.label}
            </Link>
          ))}
        </p>
      )}
    </article>
  );
}