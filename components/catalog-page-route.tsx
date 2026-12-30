import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { CatalogBreadcrumb } from "@/components/catalog-breadcrumb"
import { CatalogNavigation } from "@/components/catalog-navigation"
import { CatalogPagination } from "@/components/catalog-pagination"
import { LiveCatalog } from "@/components/live-catalog"
import { ProductSkeleton } from "@/components/product-skeleton"
import { SameIngredientNotice } from "@/components/same-ingredient-notice"
import { MobileSearch, SiteHeader } from "@/components/site-header"
import { catalogPageHref, catalogPageLabel } from "@/lib/catalog/format"
import { MIN_PRODUCTS_PER_CATALOG_PAGE } from "@/lib/catalog/indexing"
import { parsePage } from "@/lib/catalog/refine"
import { getCatalogPage, listCatalogPageProducts } from "@/lib/db/cached"
import type { CatalogPageKind } from "@/lib/db/catalog"
import { catalogPageDescription, catalogPageSubject } from "@/lib/seo"
import { OPEN_GRAPH_DEFAULTS } from "@/lib/site"

const PAGE_SIZE = 48

const INDEX_PAGES: Record<CatalogPageKind, { name: string; path: string }> = {
  brand: { name: "Marcas", path: "/marcas" },
  ingredient: { name: "Princípios ativos", path: "/principios-ativos" },
}

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ pagina?: string | string[] }>
}

function pageCountOf(products: number) {
  return Math.max(1, Math.ceil(products / PAGE_SIZE))
}

/**
 * generateMetadata and the page of /marca/[slug] and /principio-ativo/[slug]:
 * the facts of the brand or ingredient, then its products, 48 per page.
 */
export function catalogPageRoute(kind: CatalogPageKind) {
  // Shared by generateMetadata and the page so a request reads the row once.
  const getPage = cache((slug: string) => getCatalogPage(kind, slug))

  async function generateMetadata({
    params,
    searchParams,
  }: Props): Promise<Metadata> {
    const { slug } = await params
    const number = parsePage((await searchParams).pagina)
    const page = await getPage(slug)
    if (!page || number > pageCountOf(page.products)) {
      return { title: "Página não encontrada" }
    }

    const subject = catalogPageSubject(kind, page.name)
    const title = `Produtos ${subject}: compare preços em ${page.pharmacies} farmácias${number > 1 ? ` (página ${number})` : ""}`
    const description = catalogPageDescription(kind, page)
    // Each page of the list is its own canonical: its products are not on
    // page 1.
    const canonical = catalogPageHref(kind, page.slug, number)
    return {
      title,
      description,
      alternates: { canonical },
      // With one or two products, the page would be a thin copy of theirs.
      robots:
        page.products < MIN_PRODUCTS_PER_CATALOG_PAGE
          ? { index: false, follow: true }
          : undefined,
      openGraph: { ...OPEN_GRAPH_DEFAULTS, title, description, url: canonical },
    }
  }

  async function CatalogPageRoute({ params, searchParams }: Props) {
    const { slug } = await params
    const number = parsePage((await searchParams).pagina)
    const page = await getPage(slug)
    if (!page) notFound()
    const pageCount = pageCountOf(page.products)
    if (number > pageCount) notFound()

    const groups = await listCatalogPageProducts(
      kind,
      page.slug,
      number,
      PAGE_SIZE
    )
    const subject = catalogPageSubject(kind, page.name)

    return (
      <CatalogNavigation productFallback={<ProductSkeleton />}>
        <AppShell header={<SiteHeader />}>
          <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
            <MobileSearch />
            <CatalogBreadcrumb
              trail={[
                { name: "Catálogo", path: "/" },
                INDEX_PAGES[kind],
                {
                  name: catalogPageLabel(kind, page.name),
                  path: catalogPageHref(kind, page.slug),
                },
              ]}
            />

            <header className="max-w-3xl space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-pretty sm:text-3xl">
                Produtos {subject}
              </h1>
              <p className="leading-relaxed text-muted-foreground">
                {catalogPageDescription(kind, page)} Preços atualizados em{" "}
                <time dateTime={page.updatedAt}>
                  {new Date(page.updatedAt).toLocaleDateString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}
                </time>
                .
              </p>
            </header>
            {kind === "ingredient" ? <SameIngredientNotice /> : null}

            <section aria-label={`Produtos ${subject}`} className="space-y-4">
              <LiveCatalog
                className="space-y-3 md:grid md:grid-cols-3 md:gap-3 md:space-y-0 lg:grid-cols-4 xl:grid-cols-6"
                initialGroups={groups}
                view={null}
              />
              <CatalogPagination
                href={(target) => catalogPageHref(kind, page.slug, target)}
                page={number}
                pageCount={pageCount}
              />
            </section>
          </div>
        </AppShell>
      </CatalogNavigation>
    )
  }

  return { generateMetadata, CatalogPageRoute }
}
