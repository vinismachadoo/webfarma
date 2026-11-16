import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import type { Metadata } from "next"
import { LANDING_LINKS, Landing } from "@/components/landing"
import { CatalogProduct } from "@/components/catalog-product"
import { MobileFilters } from "@/components/mobile-filters"
import { AppShell } from "@/components/app-shell"
import { SidebarContent, SidebarGroup } from "@/components/ui/sidebar"
import { MobileSearch, SiteHeader } from "@/components/site-header"
import {
  CatalogToolbar,
  ClearFiltersLink,
  ViewToggle,
} from "@/components/catalog-toolbar"
import { badgeVariants } from "@/components/ui/badge"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  catalogSearchHref,
  hasActiveFilters,
  parseCatalogRefine,
  priceBounds,
  priceHistogram,
  refineGroups,
  SORT_LABELS,
} from "@/lib/catalog/refine"
import { countOffers, countOffersByPharmacy, searchCompared } from "@/lib/db/catalog"
import { cn } from "@/lib/utils"

const SUGGESTED_SEARCHES = [
  "novalgina",
  "fralda",
  "dipirona",
  "dorflex",
  "neosaldina",
]

type SearchParams = {
  q?: string | string[]
  visao?: string | string[]
  ordem?: string | string[]
  rede?: string | string[]
  min?: string | string[]
  max?: string | string[]
}

function firstParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? ""
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}): Promise<Metadata> {
  const params = await searchParams
  const query = firstParam(params.q)
  if (query) return { title: query }
  return { title: "Compare preços de farmácia" }
}

function SuggestedSearches() {
  return (
    <ul className="flex flex-wrap gap-2">
      {SUGGESTED_SEARCHES.map((term) => (
        <li key={term}>
          <a className={badgeVariants({ variant: "outline" })} href={catalogSearchHref(term)}>
            {term}
          </a>
        </li>
      ))}
    </ul>
  )
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const query = firstParam(params.q)
  const refine = parseCatalogRefine(params)
  const total = await countOffers()
  const byPharmacy = await countOffersByPharmacy()
  const matches = query ? await searchCompared(query) : []
  const bounds = priceBounds(matches)
  const groups = refineGroups(matches, refine)
  const bins = priceHistogram(
    refineGroups(matches, { ...refine, minPrice: null, maxPrice: null }),
    bounds
  )
  const filtered = hasActiveFilters(refine)

  const filtersBody = (
    <div className="flex flex-col gap-4">
      {filtered ? (
        <div className="flex justify-end">
          <ClearFiltersLink query={query} view={refine.view} />
        </div>
      ) : null}
      <CatalogToolbar
        bins={bins}
        bounds={bounds}
        key={catalogSearchHref(query, refine)}
        query={query}
        refine={refine}
      />
    </div>
  )

  const filtersSidebar = (
    <SidebarContent>
      <SidebarGroup className="p-4">{filtersBody}</SidebarGroup>
    </SidebarContent>
  )

  const hasResults = Boolean(query) && matches.length > 0

  return (
    <AppShell
      header={
        <SiteHeader
          links={query ? undefined : LANDING_LINKS}
          query={query}
          refine={refine}
        />
      }
      sidebar={hasResults ? filtersSidebar : undefined}
    >
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-3 focus:ring-ring/50"
        href="#catalogo"
      >
        Ir para o catálogo
      </a>
      {!query ? (
        <Landing byPharmacy={byPharmacy} total={total} />
      ) : matches.length === 0 ? (
        <div
          className="mx-auto w-full max-w-5xl scroll-mt-6 px-4 py-10 sm:px-6"
          id="catalogo"
        >
          <MobileSearch query={query} refine={refine} />
          <Empty className="mt-4 border border-dashed md:mt-0">
            <EmptyHeader>
              <EmptyTitle>Nenhum resultado para “{query}”</EmptyTitle>
              <EmptyDescription>
                Tente outro nome, a marca ou o EAN. O catálogo só mostra o que
                já foi salvo no banco.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <SuggestedSearches />
            </EmptyContent>
          </Empty>
        </div>
      ) : (
        <div className="w-full px-4 py-6 sm:px-6">
          <div className="min-w-0 scroll-mt-20 space-y-4" id="catalogo">
            <MobileSearch query={query} refine={refine} />
            <div className="flex items-center justify-between gap-3">
              <Breadcrumb className="min-w-0">
                <BreadcrumbList>
                  <BreadcrumbItem>
                    <BreadcrumbLink href="/">Catálogo</BreadcrumbLink>
                  </BreadcrumbItem>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem className="min-w-0">
                    <BreadcrumbPage className="line-clamp-1">
                      Resultados para “{query}”
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </BreadcrumbList>
              </Breadcrumb>
              <h1 className="sr-only">
                {groups.length}{" "}
                {groups.length === 1
                  ? "produto encontrado"
                  : "produtos encontrados"}
              </h1>
              <div className="flex shrink-0 items-center gap-2">
                <MobileFilters>{filtersBody}</MobileFilters>
                <ViewToggle query={query} refine={refine} />
              </div>
            </div>

            {groups.length === 0 ? (
              <Empty className="border border-dashed">
                <EmptyHeader>
                  <EmptyTitle>Nenhum produto com esses filtros</EmptyTitle>
                  <EmptyDescription>
                    Ajuste a rede ou a faixa de preço para ver de novo os{" "}
                    {matches.length} resultados de “{query}”.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <ClearFiltersLink query={query} view={refine.view} />
                </EmptyContent>
              </Empty>
            ) : (
              <ul
                className={cn(
                  refine.view === "grade"
                    ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
                    : refine.view === "lista"
                      ? "space-y-3"
                      : "space-y-3 md:grid md:grid-cols-3 md:gap-3 md:space-y-0 lg:grid-cols-4 xl:grid-cols-6"
                )}
              >
                {groups.map((group) => (
                  <li key={group.key}>
                    <CatalogProduct group={group} layout={refine.view} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}
