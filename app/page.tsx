import { cache, Suspense } from "react"
import type { Metadata } from "next"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { JsonLd } from "@/components/json-ld"
import { LANDING_LINKS, Landing } from "@/components/landing"
import { LandingNumbers } from "@/components/landing-numbers"
import { LiveCatalog } from "@/components/live-catalog"
import { PopularBrands } from "@/components/popular-brands"
import { CatalogPagination } from "@/components/catalog-pagination"
import { PageSizeSelect } from "@/components/page-size-select"
import { MobileFilters } from "@/components/mobile-filters"
import { AppShell } from "@/components/app-shell"
import { ProductSkeleton } from "@/components/product-skeleton"
import {
  CatalogNavigation,
  CatalogPending,
} from "@/components/catalog-navigation"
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
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import {
  MIN_QUERY_MESSAGE,
  catalogSearchHref,
  hasActiveFilters,
  isSearchableQuery,
  parseCatalogRefine,
  parsePage,
  type CatalogRefine,
} from "@/lib/catalog/refine"
import { searchCatalog, type CatalogSearch } from "@/lib/db/catalog"
import { siteJsonLd } from "@/lib/seo"
import { SITE_NAME } from "@/lib/site"
import { cn } from "cn"

const SUGGESTED_SEARCHES = [
  "Novalgina",
  "Benegrip",
  "Stodal",
  "Cicaplast",
  "Neosoro",
]

type SearchParams = {
  q?: string | string[]
  visao?: string | string[]
  ordem?: string | string[]
  rede?: string | string[]
  min?: string | string[]
  max?: string | string[]
  pagina?: string | string[]
  limite?: string | string[]
}

function firstParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? ""
}

// Shared by the sidebar and the results so a search hits the database once per
// request. `cache` compares arguments by identity, hence the single string.
const getSearchByKey = cache((key: string) => {
  const [query, refine, page] = JSON.parse(key) as [
    string,
    CatalogRefine,
    number,
  ]
  return searchCatalog(query, refine, page)
})
const getSearch = (query: string, refine: CatalogRefine, page: number) =>
  getSearchByKey(JSON.stringify([query, refine, page]))

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}): Promise<Metadata> {
  const params = await searchParams
  const query = firstParam(params.q)
  // Search results are endless filter and page combinations of the product
  // pages: keep them out of the index, but let crawlers follow their links.
  if (query) {
    return {
      title: { absolute: `${query} · ${SITE_NAME}` },
      robots: { index: false, follow: true },
    }
  }
  return {
    // The layout's title template applies to child segments only, not to the
    // page that shares its segment.
    title: { absolute: `Compare preços de farmácia · ${SITE_NAME}` },
    alternates: { canonical: "/" },
  }
}

function SuggestedSearches() {
  return (
    <ul className="flex flex-wrap gap-2">
      {SUGGESTED_SEARCHES.map((term) => (
        <li key={term}>
          <a
            className={badgeVariants({ variant: "outline" })}
            href={catalogSearchHref(term)}
          >
            {term}
          </a>
        </li>
      ))}
    </ul>
  )
}

function FiltersBody({
  query,
  refine,
  search,
}: {
  query: string
  refine: CatalogRefine
  search: CatalogSearch
}) {
  return (
    <div className="flex flex-col gap-4">
      {hasActiveFilters(refine) ? (
        <div className="flex justify-end">
          <ClearFiltersLink query={query} refine={refine} />
        </div>
      ) : null}
      <CatalogToolbar
        bins={search.bins}
        bounds={search.bounds}
        key={catalogSearchHref(query, refine)}
        query={query}
        refine={refine}
      />
    </div>
  )
}

async function SearchSidebar({
  query,
  refine,
  page,
}: {
  query: string
  refine: CatalogRefine
  page: number
}) {
  const search = await getSearch(query, refine, page)
  if (search.matches === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Sem filtros para esta busca.
      </p>
    )
  }
  return <FiltersBody query={query} refine={refine} search={search} />
}

function SidebarSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      {[4, 6, 3].map((rows) => (
        <div className="flex flex-col gap-2" key={rows}>
          <Skeleton className="h-4 w-20" />
          {Array.from({ length: rows }, (_, i) => (
            <Skeleton className="h-5 w-full" key={i} />
          ))}
        </div>
      ))}
    </div>
  )
}

function SearchingState() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div
        className="flex items-center gap-2 text-sm font-medium text-muted-foreground"
        role="status"
      >
        <Spinner aria-label="Carregando" className="size-4" />
        Buscando resultados…
      </div>
      <ul
        aria-hidden
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
      >
        {Array.from({ length: 12 }, (_, i) => (
          <li
            className="rounded-2xl bg-card p-2.5 ring-1 ring-foreground/10"
            key={i}
          >
            <Skeleton className="aspect-square w-full rounded-xl" />
            <Skeleton className="mt-3 h-4 w-4/5" />
            <Skeleton className="mt-2 h-3 w-1/2" />
            <Skeleton className="mt-4 h-5 w-1/3" />
          </li>
        ))}
      </ul>
    </div>
  )
}

async function SearchResults({
  query,
  refine,
  page,
}: {
  query: string
  refine: CatalogRefine
  page: number
}) {
  const search = await getSearch(query, refine, page)
  const { groups, total } = search

  if (search.matches === 0) {
    return (
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyTitle>Nenhum resultado para “{query}”</EmptyTitle>
          <EmptyDescription>
            Tente outro nome, a marca ou o EAN. O catálogo só mostra o que já
            foi salvo no banco.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <SuggestedSearches />
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <>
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
          {total.toLocaleString("pt-BR")}{" "}
          {total === 1 ? "produto encontrado" : "produtos encontrados"}
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <MobileFilters>
            <FiltersBody query={query} refine={refine} search={search} />
          </MobileFilters>
          <PageSizeSelect query={query} refine={refine} />
          <ViewToggle page={search.page} query={query} refine={refine} />
        </div>
      </div>

      {groups.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyTitle>Nenhum produto com esses filtros</EmptyTitle>
            <EmptyDescription>
              Ajuste a rede ou a faixa de preço para ver de novo os{" "}
              {search.matches.toLocaleString("pt-BR")}{" "}
              {search.matches === 1 ? "resultado" : "resultados"} de “{query}”.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <ClearFiltersLink query={query} refine={refine} />
          </EmptyContent>
        </Empty>
      ) : (
        <LiveCatalog
          className={cn(
            refine.view === "grade"
              ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"
              : refine.view === "lista"
                ? "space-y-3"
                : "space-y-3 md:grid md:grid-cols-3 md:gap-3 md:space-y-0 lg:grid-cols-4 xl:grid-cols-6"
          )}
          initialGroups={groups}
          view={refine.view}
        />
      )}

      <CatalogPagination
        href={(target) => catalogSearchHref(query, refine, target)}
        page={search.page}
        pageCount={search.pageCount}
      />
    </>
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
  const page = parsePage(params.pagina)

  const searchable = isSearchableQuery(query)

  const sidebar = searchable ? (
    <SidebarContent>
      <SidebarGroup className="p-4">
        <Suspense fallback={<SidebarSkeleton />}>
          <SearchSidebar page={page} query={query} refine={refine} />
        </Suspense>
      </SidebarGroup>
    </SidebarContent>
  ) : undefined

  return (
    <CatalogNavigation productFallback={<ProductSkeleton />}>
      <AppShell
        header={
          <SiteHeader
            links={query ? undefined : LANDING_LINKS}
            query={query}
            refine={refine}
          />
        }
        sidebar={sidebar}
      >
        <a
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:ring-3 focus:ring-ring/50"
          href={query ? "#catalogo" : "#topo"}
        >
          {query ? "Ir para o catálogo" : "Ir para o início"}
        </a>
        {!query ? <JsonLd data={siteJsonLd()} /> : null}
        {!query ? (
          <Landing
            // Outside Suspense: the offer count is the LCP element, so it must
            // arrive in the first HTML instead of a streamed swap.
            numbers={<LandingNumbers />}
            // Outside Suspense too: crawlers must find these links in the HTML.
            brands={<PopularBrands />}
          />
        ) : (
          <div className="w-full px-4 py-6 sm:px-6">
            <div className="min-w-0 scroll-mt-20 space-y-4" id="catalogo">
              <MobileSearch query={query} refine={refine} />
              {searchable ? (
                // Outside Suspense: the first product card is the LCP element,
                // so the results must arrive in the first HTML. Filter changes
                // show the searching state through CatalogNavigation instead.
                <CatalogPending fallback={<SearchingState />}>
                  <SearchResults page={page} query={query} refine={refine} />
                </CatalogPending>
              ) : (
                // Only reachable by editing the URL or following an old link.
                <Empty className="border border-dashed">
                  <EmptyHeader>
                    <EmptyTitle>{MIN_QUERY_MESSAGE}</EmptyTitle>
                  </EmptyHeader>
                  <EmptyContent>
                    <SuggestedSearches />
                  </EmptyContent>
                </Empty>
              )}
            </div>
          </div>
        )}
      </AppShell>
    </CatalogNavigation>
  )
}
