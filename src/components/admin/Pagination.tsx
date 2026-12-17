import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const totalPages = Math.ceil(total / pageSize) || 1;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3.5 sm:py-4 border-t border-slate-100"
    >
      <div className="text-xs sm:text-sm text-slate-500 text-center sm:text-left">
        Showing <span className="font-medium text-slate-900">{total === 0 ? 0 : start}</span> to{" "}
        <span className="font-medium text-slate-900">{end}</span> of{" "}
        <span className="font-medium text-slate-900">{total}</span> results
      </div>
      <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="h-11 sm:h-8 min-w-[44px] px-3.5 sm:px-3"
        >
          <ChevronLeft className="h-4 w-4 sm:mr-1" aria-hidden="true" />
          <span>Previous</span>
        </Button>
        <div className="text-xs sm:text-sm font-medium px-2 text-slate-700 whitespace-nowrap text-center">
          Page {page} of {totalPages}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="h-11 sm:h-8 min-w-[44px] px-3.5 sm:px-3"
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4 sm:ml-1" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
