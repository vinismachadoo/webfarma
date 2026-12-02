import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "lucide-react"
import { cn } from "cn"
import { buttonVariants } from "@/components/ui/button"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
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

/** A pagination button; without an href it stays in place, but disabled. */
function PageButton({
  href,
  label,
  active = false,
  size = "default",
  className,
  children,
}: {
  href: string | null
  label: string
  active?: boolean
  size?: "default" | "icon"
  className?: string
  children: React.ReactNode
}) {
  const classes = cn(
    buttonVariants({ variant: active ? "outline" : "ghost", size }),
    !href && "pointer-events-none opacity-50",
    className
  )

  return href ? (
    <a
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={classes}
      href={href}
    >
      {children}
    </a>
  ) : (
    <span aria-disabled="true" aria-label={label} className={classes} role="link">
      {children}
    </span>
  )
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
  const previous = page > 1
  const next = page < pageCount
  // Small screens only have room for the four arrows and the current position.
  const text = "hidden lg:inline"

  return (
    <Pagination aria-label="Paginação" className="pt-2">
      <PaginationContent>
        <PaginationItem>
          <PageButton href={previous ? href(1) : null} label="Primeira página">
            <ChevronsLeftIcon data-icon="inline-start" />
            <span className={text}>Primeira</span>
          </PageButton>
        </PaginationItem>
        <PaginationItem>
          <PageButton
            href={previous ? href(page - 1) : null}
            label="Página anterior"
          >
            <ChevronLeftIcon data-icon="inline-start" />
            <span className={text}>Anterior</span>
          </PageButton>
        </PaginationItem>
        <PaginationItem className="px-2 text-sm tabular-nums sm:hidden">
          {page} de {pageCount}
        </PaginationItem>
        {pageItems(page, pageCount).map((item, index) =>
          item === null ? (
            <PaginationItem className="hidden sm:block" key={`gap-${index}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem className="hidden sm:block" key={item}>
              <PageButton
                active={item === page}
                className="min-w-8"
                href={href(item)}
                label={`Página ${item}`}
              >
                {item}
              </PageButton>
            </PaginationItem>
          )
        )}
        <PaginationItem>
          <PageButton
            href={next ? href(page + 1) : null}
            label="Próxima página"
          >
            <span className={text}>Próxima</span>
            <ChevronRightIcon data-icon="inline-end" />
          </PageButton>
        </PaginationItem>
        <PaginationItem>
          <PageButton
            href={next ? href(pageCount) : null}
            label="Última página"
          >
            <span className={text}>Última</span>
            <ChevronsRightIcon data-icon="inline-end" />
          </PageButton>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}
