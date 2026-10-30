import { cn } from "@/frontend/lib/utils";
import { PaginationLink } from "@frontend/components/ui/pagination";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface TablePaginationProps {
  /**
   * Current page number (1-indexed)
   */
  currentPage: number;
  /**
   * Total number of items
   */
  totalItems: number;
  /**
   * Number of items per page
   */
  itemsPerPage: number;
  /**
   * Callback function called when page changes
   * @param newPage The new page number (1-indexed)
   */
  onPageChange: (newPage: number) => void;
}

/**
 * Pagination controls component for tables
 * Displays item count and navigation arrows
 */
export const TablePagination = ({
  currentPage,
  totalItems,
  itemsPerPage,
  onPageChange,
}: TablePaginationProps) => {
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const paginationDisplay = `${startIndex + 1}-${endIndex} of ${totalItems}`;

  // Don't render if there's only one page or no items
  if (totalItems <= itemsPerPage) {
    return null;
  }

  return (
    <div className="mt-3 flex items-center gap-2">
      <div className="text-xs text-primary">{paginationDisplay}</div>
      <div className="flex items-center gap-1">
        <PaginationLink
          href="#"
          onClick={(e) => {
            e.preventDefault();
            if (currentPage > 1) {
              onPageChange(currentPage - 1);
            }
          }}
          isActive={true}
          size="icon"
          className={cn(
            "size-7",
            currentPage === 1
              ? "pointer-events-none opacity-50"
              : "cursor-pointer",
          )}
        >
          <ArrowLeft className="size-3" />
          <span className="sr-only">Previous page</span>
        </PaginationLink>

        <PaginationLink
          href="#"
          onClick={(e) => {
            e.preventDefault();
            if (currentPage < totalPages) {
              onPageChange(currentPage + 1);
            }
          }}
          isActive={true}
          size="icon"
          className={cn(
            "size-7",
            currentPage === totalPages
              ? "pointer-events-none opacity-50"
              : "cursor-pointer",
          )}
        >
          <ArrowRight className="size-3" />
          <span className="sr-only">Next page</span>
        </PaginationLink>
      </div>
    </div>
  );
};
