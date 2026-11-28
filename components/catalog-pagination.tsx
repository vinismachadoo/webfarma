import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { catalogSearchHref, type CatalogRefine } from "@/lib/catalog/refine"

/** First, last and the current page with its neighbors; null marks a gap. */
function pageItems(page: number, pageCount: number) {
  const pages = [
    ...new Set([1, page - 1, page, page + 1, pageCount]),
  ]
    .filter((item) => item >= 1 && item <= pageCount)
    .sort((a, b) => a - b)

  return pages.flatMap((item, index) => {
    const gap = item - (pages[index - 1] ?? 0)
    if (gap === 2) return [item - 1, item]
    return gap > 2 ? [null, item] : [item]
  })
}

export function CatalogPagination({
  query,
  refine,
  page,
  pageCount,
}: {
  query: string
  refine: CatalogRefine
  page: number
  pageCount: number
}) {
  if (pageCount <= 1) return null
  const href = (target: number) => catalogSearchHref(query, refine, target)

  return (
    <Pagination aria-label="Paginação" className="pt-2">
      <PaginationContent>
        {page > 1 ? (
          <PaginationItem>
            <PaginationPrevious
              aria-label="Página anterior"
              href={href(page - 1)}
              text="Anterior"
            />
          </PaginationItem>
        ) : null}
        {pageItems(page, pageCount).map((item, index) =>
          item === null ? (
            <PaginationItem key={`gap-${index}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={item}>
              <PaginationLink
                aria-label={`Página ${item}`}
                href={href(item)}
                isActive={item === page}
              >
                {item}
              </PaginationLink>
            </PaginationItem>
          )
        )}
        {page < pageCount ? (
          <PaginationItem>
            <PaginationNext
              aria-label="Próxima página"
              href={href(page + 1)}
              text="Próxima"
            />
          </PaginationItem>
        ) : null}
      </PaginationContent>
    </Pagination>
  )
}
