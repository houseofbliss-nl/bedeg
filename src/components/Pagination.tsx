/**
 * Previous/Next pagination with progress bar and "Showing X of Y" text.
 */
export function Pagination({
  page,
  totalPages,
  onChange,
  totalItems,
  itemsPerPage,
}: {
  page: number;
  totalPages: number;
  onChange: (n: number) => void;
  totalItems?: number;
  itemsPerPage?: number;
}) {
  if (totalPages <= 1) return null;

  const shown = Math.min((itemsPerPage ?? 50) * page, totalItems ?? page * (itemsPerPage ?? 50));
  const total = totalItems ?? totalPages * (itemsPerPage ?? 50);
  const progress = Math.round((shown / total) * 100);

  const isFirst = page <= 1;
  const isLast = page >= totalPages;

  return (
    <div className="flex flex-col items-center gap-4 py-8 px-4">
      <p className="text-sm text-[#9CA3AF]">
        Showing {shown} of {total}
      </p>

      <div className="w-full max-w-xs h-[3px] bg-[#E5E5E5] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#FFC72C] transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="flex gap-3 mt-1">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={isFirst}
          className="px-8 py-3 border border-[#FFC72C] text-[#F4F4F5] text-[15px] font-semibold rounded-none hover:bg-[#FFC72C] hover:text-[#0B0B0F] transition-colors disabled:border-[#3A3A44] disabled:text-[#52525B] disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#52525B]"
        >
          ← Previous
        </button>
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={isLast}
          className="px-8 py-3 border border-[#FFC72C] text-[#F4F4F5] text-[15px] font-semibold rounded-none hover:bg-[#FFC72C] hover:text-[#0B0B0F] transition-colors disabled:border-[#3A3A44] disabled:text-[#52525B] disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[#52525B]"
        >
          Next →
        </button>
      </div>
    </div>
  );
}
