function formatKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function SpecificationsTable({ specs }: { specs: Record<string, string> }) {
  const entries = Object.entries(specs);
  if (entries.length === 0) return null;
  return (
    <dl className="overflow-hidden">
      {entries.map(([k, v], i) => (
        <div
          key={k}
          className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] ${
            i > 0 ? "border-t border-[#26262E]" : ""
          }`}
        >
          <dt className="bg-[#1C1C24] px-5 py-5 text-[15px] text-[#9CA3AF]">
            {formatKey(k)}
          </dt>
          <dd className="bg-[#1C1C24] px-5 py-5 text-[15px] text-[#F4F4F5]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
