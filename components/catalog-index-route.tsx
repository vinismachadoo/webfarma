import type { Metadata } from "next"
import Link from "next/link"
import { AppShell } from "@/components/app-shell"
import { CatalogBreadcrumb } from "@/components/catalog-breadcrumb"
import { MobileSearch, SiteHeader } from "@/components/site-header"
import { catalogPageHref, catalogPageLabel } from "@/lib/catalog/format"
import { MIN_PRODUCTS_PER_CATALOG_PAGE } from "@/lib/catalog/indexing"
import { stripAccents } from "@/lib/catalog/normalize"
import { listCatalogLinks } from "@/lib/db/cached"
import type { CatalogPageKind } from "@/lib/db/catalog"
import { OPEN_GRAPH_DEFAULTS } from "@/lib/site"

const INDEXES = {
  brand: {
    path: "/marcas",
    name: "Marcas",
    title: "Marcas de A a Z",
    description:
      "Todas as marcas do catálogo, de A a Z, com o número de produtos de cada uma. Escolha uma para comparar os preços dos produtos dela nas farmácias.",
    intro: (count: string) =>
      `${count} marcas com pelo menos ${MIN_PRODUCTS_PER_CATALOG_PAGE} produtos à venda em mais de uma farmácia. Escolha uma para comparar os preços dos produtos dela.`,
    other: "ingredient",
  },
  ingredient: {
    path: "/principios-ativos",
    name: "Princípios ativos",
    title: "Princípios ativos de A a Z",
    description:
      "Todos os princípios ativos do catálogo, de A a Z, com o número de produtos de cada um. Escolha um para comparar os preços dos produtos com ele nas farmácias.",
    intro: (count: string) =>
      `${count} princípios ativos com pelo menos ${MIN_PRODUCTS_PER_CATALOG_PAGE} produtos à venda em mais de uma farmácia. Escolha um para comparar os preços dos produtos com ele.`,
    other: "brand",
  },
} as const

/** The index letter of a name: A to Z, or # for digits and symbols. */
function letterOf(name: string) {
  const first = stripAccents(name).charAt(0).toUpperCase()
  return first >= "A" && first <= "Z" ? first : "#"
}

/**
 * The metadata and page of /marcas and /principios-ativos: every brand or
 * ingredient page worth indexing, by letter.
 */
export function catalogIndexRoute(kind: CatalogPageKind) {
  const index = INDEXES[kind]
  const other = INDEXES[index.other]

  const metadata: Metadata = {
    title: index.title,
    description: index.description,
    alternates: { canonical: index.path },
    openGraph: {
      ...OPEN_GRAPH_DEFAULTS,
      title: index.title,
      description: index.description,
      url: index.path,
    },
  }

  async function CatalogIndexRoute() {
    const pages = await listCatalogLinks(kind, {
      minProducts: MIN_PRODUCTS_PER_CATALOG_PAGE,
      order: "name",
    })
    const sections = new Map<string, typeof pages>()
    for (const page of pages.sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" })
    )) {
      const letter = letterOf(page.name)
      sections.set(letter, [...(sections.get(letter) ?? []), page])
    }
    const letters = [...sections.keys()].sort((a, b) =>
      a === "#" ? -1 : b === "#" ? 1 : a.localeCompare(b)
    )
    const anchor = (letter: string) =>
      `letra-${letter === "#" ? "0-9" : letter.toLowerCase()}`

    return (
      <AppShell header={<SiteHeader />}>
        <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
          <MobileSearch />
          <CatalogBreadcrumb
            trail={[
              { name: "Catálogo", path: "/" },
              { name: index.name, path: index.path },
            ]}
          />

          <header className="max-w-3xl space-y-2">
            <h1 className="text-xl font-semibold tracking-tight sm:text-3xl">
              {index.title}
            </h1>
            <p className="leading-relaxed text-muted-foreground">
              {index.intro(pages.length.toLocaleString("pt-BR"))} Veja também:{" "}
              <Link
                className="font-medium text-foreground underline-offset-4 hover:underline"
                href={other.path}
              >
                {other.name.toLowerCase()}
              </Link>
              .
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
                  {sections.get(letter)!.map((page) => (
                    <li key={page.slug}>
                      <Link
                        className="flex items-baseline justify-between gap-3 rounded-md px-2 py-1 hover:bg-muted"
                        href={catalogPageHref(kind, page.slug)}
                        prefetch={false}
                      >
                        <span className="truncate">
                          {catalogPageLabel(kind, page.name)}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                          {page.products.toLocaleString("pt-BR")}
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

  return { metadata, CatalogIndexRoute }
}
