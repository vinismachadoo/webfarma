import { cache } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AppShell } from "@/components/app-shell"
import { CatalogNavigation } from "@/components/catalog-navigation"
import { CatalogPagination } from "@/components/catalog-pagination"
import { JsonLd } from "@/components/json-ld"
import { LiveCatalog } from "@/components/live-catalog"
import { ProductSkeleton } from "@/components/product-skeleton"
import { MobileSearch, SiteHeader } from "@/components/site-header"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { brandHref } from "@/lib/catalog/format"
import { MIN_PRODUCTS_PER_BRAND_PAGE } from "@/lib/catalog/indexing"
import { parsePage } from "@/lib/catalog/refine"
import { getBrandPage, listBrandProducts } from "@/lib/db/catalog"
import { brandDescription, breadcrumbJsonLd } from "@/lib/seo"
import { OPEN_GRAPH_DEFAULTS } from "@/lib/site"

const PAGE_SIZE = 48

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ pagina?: string | string[] }>
}

// Shared by generateMetadata and the page so a request reads the brand once.
const getBrand = cache((slug: string) => getBrandPage(slug))

function pageCountOf(products: number) {
  return Math.max(1, Math.ceil(products / PAGE_SIZE))
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { slug } = await params
  const page = parsePage((await searchParams).pagina)
  const brand = await getBrand(slug)
  if (!brand || page > pageCountOf(brand.products)) {
    return { title: "Marca não encontrada" }
  }

  const title = `Produtos ${brand.name}: compare preços em ${brand.pharmacies} farmácias${page > 1 ? ` (página ${page})` : ""}`
  const description = brandDescription(brand)
  // Each page of the list is its own canonical: its products are not on page 1.
  const canonical = brandHref(brand.slug, page)
  return {
    title,
    description,
    alternates: { canonical },
    // A brand with one or two products would be a thin copy of their pages.
    robots:
      brand.products < MIN_PRODUCTS_PER_BRAND_PAGE
        ? { index: false, follow: true }
        : undefined,
    openGraph: { ...OPEN_GRAPH_DEFAULTS, title, description, url: canonical },
  }
}

export default async function BrandPage({ params, searchParams }: Props) {
  const { slug } = await params
  const page = parsePage((await searchParams).pagina)
  const brand = await getBrand(slug)
  if (!brand) notFound()
  const pageCount = pageCountOf(brand.products)
  if (page > pageCount) notFound()

  const groups = await listBrandProducts(brand.slug, page, PAGE_SIZE)
  const updatedAt = new Date(brand.updatedAt)

  return (
    <CatalogNavigation productFallback={<ProductSkeleton />}>
      <AppShell header={<SiteHeader />}>
        <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
          <JsonLd
            data={breadcrumbJsonLd([
              { name: "Catálogo", path: "/" },
              { name: "Marcas", path: "/marcas" },
              { name: brand.name, path: brandHref(brand.slug) },
            ])}
          />
          <MobileSearch />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="/">Catálogo</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="/marcas">Marcas</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{brand.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <header className="max-w-3xl space-y-2">
            <h1 className="text-xl font-semibold tracking-tight text-pretty sm:text-3xl">
              Produtos {brand.name}
            </h1>
            <p className="leading-relaxed text-muted-foreground">
              {brandDescription(brand)} Preços atualizados em{" "}
              <time dateTime={brand.updatedAt}>
                {updatedAt.toLocaleDateString("pt-BR", {
                  timeZone: "America/Sao_Paulo",
                })}
              </time>
              .
            </p>
          </header>

          <section aria-label={`Produtos ${brand.name}`} className="space-y-4">
            <LiveCatalog
              className="space-y-3 md:grid md:grid-cols-3 md:gap-3 md:space-y-0 lg:grid-cols-4 xl:grid-cols-6"
              initialGroups={groups}
              view={null}
            />
            <CatalogPagination
              href={(target) => brandHref(brand.slug, target)}
              page={page}
              pageCount={pageCount}
            />
          </section>
        </div>
      </AppShell>
    </CatalogNavigation>
  )
}
