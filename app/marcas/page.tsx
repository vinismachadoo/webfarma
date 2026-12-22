import type { Metadata } from "next"
import Link from "next/link"
import { AppShell } from "@/components/app-shell"
import { JsonLd } from "@/components/json-ld"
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
import { stripAccents } from "@/lib/catalog/normalize"
import { listBrandPages, type BrandPage } from "@/lib/db/catalog"
import { breadcrumbJsonLd } from "@/lib/seo"
import { OPEN_GRAPH_DEFAULTS } from "@/lib/site"

// Read when requested: preview builds have no DATABASE_URL, and the brands
// change with every scrape.
export const dynamic = "force-dynamic"

const title = "Marcas de A a Z"
const description =
  "Todas as marcas do catálogo, de A a Z, com o número de produtos de cada uma. Escolha uma para comparar os preços dos produtos dela nas farmácias."

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/marcas" },
  openGraph: { ...OPEN_GRAPH_DEFAULTS, title, description, url: "/marcas" },
}

/** The index letter of a brand: A to Z, or # for digits and symbols. */
function letterOf(name: string) {
  const first = stripAccents(name).charAt(0).toUpperCase()
  return first >= "A" && first <= "Z" ? first : "#"
}

export default async function BrandsPage() {
  const brands = await listBrandPages({
    minProducts: MIN_PRODUCTS_PER_BRAND_PAGE,
    order: "name",
  })
  const sections = new Map<string, BrandPage[]>()
  for (const brand of brands.sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" })
  )) {
    const letter = letterOf(brand.name)
    sections.set(letter, [...(sections.get(letter) ?? []), brand])
  }
  const letters = [...sections.keys()].sort((a, b) =>
    a === "#" ? -1 : b === "#" ? 1 : a.localeCompare(b)
  )
  const anchor = (letter: string) =>
    letter === "#" ? "marcas-0-9" : `marcas-${letter.toLowerCase()}`

  return (
    <AppShell header={<SiteHeader />}>
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <JsonLd
          data={breadcrumbJsonLd([
            { name: "Catálogo", path: "/" },
            { name: "Marcas", path: "/marcas" },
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
              <BreadcrumbPage>Marcas</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <header className="max-w-3xl space-y-2">
          <h1 className="text-xl font-semibold tracking-tight sm:text-3xl">
            {title}
          </h1>
          <p className="leading-relaxed text-muted-foreground">
            {brands.length.toLocaleString("pt-BR")} marcas com pelo menos{" "}
            {MIN_PRODUCTS_PER_BRAND_PAGE} produtos à venda em mais de uma
            farmácia. Escolha uma para comparar os preços dos produtos dela.
          </p>
        </header>

        {/* Fixed under the header from sm up: on phones it takes three rows. */}
        <nav
          aria-label="Letras"
          className="top-(--header-height) z-10 -mx-4 flex flex-wrap gap-1 border-y bg-background/95 px-4 py-2 backdrop-blur sm:sticky sm:-mx-6 sm:px-6"
        >
          {letters.map((letter) => (
            <a
              className="inline-flex size-8 items-center justify-center rounded-md text-sm font-medium hover:bg-muted"
              href={`#${anchor(letter)}`}
              key={letter}
            >
              {letter}
            </a>
          ))}
        </nav>

        <div className="space-y-8">
          {letters.map((letter) => (
            <section
              aria-labelledby={anchor(letter)}
              className="space-y-3"
              key={letter}
            >
              <h2
                className="scroll-mt-20 text-lg font-semibold tracking-tight sm:scroll-mt-32"
                id={anchor(letter)}
              >
                {letter === "#" ? "0–9 e símbolos" : letter}
              </h2>
              <ul className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
                {sections.get(letter)!.map((brand) => (
                  <li key={brand.slug}>
                    <Link
                      className="flex items-baseline justify-between gap-3 rounded-md px-2 py-1 hover:bg-muted"
                      href={brandHref(brand.slug)}
                      prefetch={false}
                    >
                      <span className="truncate">{brand.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {brand.products.toLocaleString("pt-BR")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </AppShell>
  )
}
