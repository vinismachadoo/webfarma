import { cache, Fragment } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ExternalLinkIcon } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { PharmacyLogo } from "@/components/pharmacy-logo"
import { ProductGallery } from "@/components/product-gallery"
import { RelatedProducts } from "@/components/related-products"
import { MobileSearch, SiteHeader } from "@/components/site-header"
import { JsonLd } from "@/components/json-ld"
import { Badge } from "@/components/ui/badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { buttonVariants } from "@/components/ui/button"
import {
  bestOffers as findBestOffers,
  brandHref,
  catalogPageHref,
  cheapestOffer,
  collectImages,
  discountPercent,
  formatPrice,
  isInStock,
  productHref,
} from "@/lib/catalog/format"
import { MIN_PRODUCTS_PER_CATALOG_PAGE } from "@/lib/catalog/indexing"
import { brandSlug, parseIngredients } from "@/lib/catalog/normalize"
import { catalogSearchHref } from "@/lib/catalog/refine"
import { findCatalogPages, getProductGroup } from "@/lib/db/cached"
import type { CatalogPage } from "@/lib/db/catalog"
import { PHARMACIES } from "@/lib/pharmacies"
import {
  isIndexable,
  productBrand,
  productBreadcrumbJsonLd,
  productDescription,
  productJsonLd,
} from "@/lib/seo"
import { OPEN_GRAPH_DEFAULTS } from "@/lib/site"
import { cn } from "cn"

function decodeKey(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

// Shared by generateMetadata and the page so a request queries the product once.
const getGroup = cache((key: string) => getProductGroup(decodeKey(key)))

/**
 * The product's brand and molecules, each with its page when that page is
 * indexed (see components/catalog-page-route.tsx).
 */
async function findCatalogLinks(
  brand: string | null,
  activeIngredient: string | null
) {
  const slug = brandSlug(brand)
  const molecules = parseIngredients(activeIngredient)
  const [brandPages, ingredientPages] = await Promise.all([
    findCatalogPages("brand", slug ? [slug] : []),
    findCatalogPages(
      "ingredient",
      molecules.map((molecule) => molecule.slug)
    ),
  ])
  const indexed = (page: CatalogPage | undefined) =>
    page && page.products >= MIN_PRODUCTS_PER_CATALOG_PAGE ? page : null

  return {
    brand: brand ? { name: brand, slug, page: indexed(brandPages[0]) } : null,
    ingredients: molecules.map((molecule) => {
      const page = indexed(
        ingredientPages.find((candidate) => candidate.slug === molecule.slug)
      )
      // The page's spelling, the most common one, when there is a page.
      return { ...molecule, name: page?.name ?? molecule.name, page }
    }),
  }
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ key: string }>
}): Promise<Metadata> {
  const { key } = await params
  const group = await getGroup(key)
  if (!group) return { title: "Produto não encontrado" }

  const description = productDescription(group)
  // The page also answers to an offer's EAN or name: point every one of those
  // URLs at the product key, so search engines index a single page per product.
  const canonical = productHref(group.key)
  const image = collectImages(group)[0]
  return {
    title: group.name,
    description,
    alternates: { canonical },
    robots: isIndexable(group) ? undefined : { index: false, follow: true },
    openGraph: {
      ...OPEN_GRAPH_DEFAULTS,
      title: group.name,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: group.name }] : undefined,
    },
  }
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ key: string }>
}) {
  const { key } = await params
  const group = await getGroup(key)
  if (!group) notFound()

  const images = collectImages(group)
  const best = cheapestOffer(group)
  const inStock = isInStock(group)
  const bestOffers = findBestOffers(group)
  const otherOffers = group.offers.filter(
    (offer) => !bestOffers.includes(offer)
  )
  const bestDiscount = best ? discountPercent(best) : null
  const pricedOffers = group.offers.filter((offer) => offer.price != null)
  const highest = pricedOffers.reduce<number | null>(
    (max, offer) => (max == null || offer.price! > max ? offer.price : max),
    null
  )
  const savings =
    group.cheapestPrice != null && highest != null && pricedOffers.length > 1
      ? highest - group.cheapestPrice
      : null

  const categories = [
    ...new Set(
      group.offers.flatMap((offer) =>
        (offer.category ?? "")
          .split("/")
          .map((word) => word.trim())
          .filter(Boolean)
      )
    ),
  ]
  const msRegistry = group.offers.find((offer) => offer.msRegistry)?.msRegistry
  const brand = productBrand(group)
  const links = await findCatalogLinks(brand, group.activeIngredient)
  // The brand's page when it is indexed, else a search for the brand.
  const brandPath = links.brand?.page
    ? brandHref(links.brand.page.slug)
    : brand
      ? catalogSearchHref(brand)
      : undefined
  const ingredientPages = links.ingredients.flatMap(({ page }) =>
    page ? [page] : []
  )
  const productLd = productJsonLd(group)

  const details: Array<[string, React.ReactNode]> = [
    [
      "Marca",
      brand ? (
        <a className="underline-offset-4 hover:underline" href={brandPath}>
          {brand}
        </a>
      ) : null,
    ],
    [
      "Princípio ativo",
      group.activeIngredient ? (
        <span className="flex flex-col gap-1">
          {group.activeIngredient}
          {ingredientPages.length > 0 ? (
            <span className="font-normal text-muted-foreground">
              Ver produtos com{" "}
              {ingredientPages.map((page, index) => (
                <Fragment key={page.slug}>
                  {index > 0 ? ", " : null}
                  <a
                    className="font-medium text-foreground underline-offset-4 hover:underline"
                    href={catalogPageHref("ingredient", page.slug)}
                  >
                    {page.name}
                  </a>
                </Fragment>
              ))}
            </span>
          ) : null}
        </span>
      ) : null,
    ],
    ["EAN", group.ean],
    ["Registro MS", msRegistry ?? null],
    [
      "Categorias",
      categories.length ? (
        <span className="flex flex-wrap gap-1.5">
          {categories.map((category) => (
            <Badge key={category} variant="secondary">
              {category}
            </Badge>
          ))}
        </span>
      ) : null,
    ],
  ]

  return (
    <AppShell header={<SiteHeader />}>
      <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6">
        {productLd ? <JsonLd data={productLd} /> : null}
        <JsonLd data={productBreadcrumbJsonLd(group, brandPath)} />
        <MobileSearch />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/">Catálogo</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            {brand ? (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink href={brandPath}>{brand}</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            ) : null}
            <BreadcrumbItem>
              <BreadcrumbPage className="line-clamp-1">
                {group.name}
              </BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
          <ProductGallery
            alt={group.name}
            images={images}
            unavailable={!inStock}
          />

          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {brand ? (
                  <Badge
                    className="h-4.5 px-1.5 text-[0.65rem] sm:h-5 sm:px-2 sm:text-xs"
                    variant="secondary"
                  >
                    {brand}
                  </Badge>
                ) : null}
              </div>
              <h1 className="text-xl font-semibold tracking-tight text-pretty sm:text-3xl">
                {group.name}
              </h1>
              {group.activeIngredient ? (
                <p className="text-sm text-muted-foreground">
                  {group.activeIngredient}
                </p>
              ) : null}
            </div>

            <div className="space-y-1 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Menor preço
              </p>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p
                  className={cn(
                    "text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl",
                    !inStock && "text-muted-foreground"
                  )}
                >
                  {formatPrice(group.cheapestPrice)}
                </p>
                {!inStock ? (
                  <Badge variant="outline">Indisponível</Badge>
                ) : null}
                {best?.listPrice &&
                best.price != null &&
                best.listPrice > best.price ? (
                  <p className="text-sm text-muted-foreground tabular-nums line-through">
                    {formatPrice(best.listPrice)}
                  </p>
                ) : null}
                {bestDiscount ? (
                  <Badge className="border-transparent bg-emerald-700 text-white">
                    -{bestDiscount}%
                  </Badge>
                ) : null}
              </div>
              {best ? (
                <div className="flex items-center gap-2 pt-1">
                  <span className="flex shrink-0 -space-x-2">
                    {bestOffers.map((offer) => (
                      <PharmacyLogo
                        key={`${offer.pharmacy}-${offer.skuId}`}
                        size="md"
                        slug={offer.pharmacy}
                        unavailable={!inStock}
                      />
                    ))}
                  </span>
                  <p className="text-sm text-muted-foreground">
                    {bestOffers.length > 1 ? "nas farmácias " : "na "}
                    <span translate="no">
                      {bestOffers
                        .map((offer) => PHARMACIES[offer.pharmacy].name)
                        .join(" e ")}
                    </span>
                    {savings != null && savings > 0
                      ? ` · economize ${formatPrice(savings)} em relação ao maior preço`
                      : null}
                  </p>
                </div>
              ) : null}
              {bestOffers.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {bestOffers.map((offer) => (
                    <a
                      className={buttonVariants()}
                      data-ml-goal="store_click"
                      data-ml-goal-pharmacy={offer.pharmacy}
                      href={offer.url}
                      key={`${offer.pharmacy}-${offer.skuId}`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {inStock ? "Comprar na " : "Ver na "}
                      {PHARMACIES[offer.pharmacy].shortName}
                      <ExternalLinkIcon data-icon="inline-end" />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>

            {otherOffers.length > 0 ? (
              <section aria-labelledby="ofertas" className="space-y-3">
                <h2 className="font-semibold tracking-tight" id="ofertas">
                  Preço em outras farmácias
                </h2>
                <ul className="space-y-2">
                  {otherOffers.map((offer) => {
                    const isBest =
                      offer.price != null &&
                      offer.price === group.cheapestPrice &&
                      (offer.available || !inStock)
                    const extra =
                      offer.price != null &&
                      group.cheapestPrice != null &&
                      offer.price > group.cheapestPrice
                        ? offer.price - group.cheapestPrice
                        : null
                    const discount = discountPercent(offer)
                    const pharmacy = PHARMACIES[offer.pharmacy]

                    return (
                      <li
                        className={cn(
                          "grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 rounded-xl p-3 ring-1 ring-foreground/10 lg:grid-cols-[auto_1fr_auto] lg:items-center",
                          isBest ? "bg-muted" : "bg-card"
                        )}
                        key={`${offer.pharmacy}-${offer.skuId}`}
                      >
                        <PharmacyLogo
                          size="md"
                          slug={offer.pharmacy}
                          unavailable={!offer.available || offer.price == null}
                        />
                        <div className="min-w-0 space-y-1">
                          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-medium">
                            <span className="whitespace-nowrap" translate="no">
                              {pharmacy.name}
                            </span>
                            {isBest ? (
                              <Badge className="border-transparent bg-primary/15 text-primary">
                                Menor preço
                              </Badge>
                            ) : null}
                            {!offer.available || offer.price == null ? (
                              <Badge variant="outline">Indisponível</Badge>
                            ) : null}
                          </p>
                          <p className="flex flex-wrap items-baseline gap-x-2">
                            <span
                              className={cn(
                                "text-lg font-semibold tabular-nums",
                                isBest && "text-primary"
                              )}
                            >
                              {formatPrice(offer.price)}
                            </span>
                            {offer.listPrice &&
                            offer.price &&
                            offer.listPrice > offer.price ? (
                              <span className="text-xs text-muted-foreground tabular-nums">
                                <span className="line-through">
                                  {formatPrice(offer.listPrice)}
                                </span>
                                {discount ? ` · -${discount}%` : null}
                              </span>
                            ) : null}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {extra != null
                              ? `${formatPrice(extra)} a mais · `
                              : ""}
                            atualizado em {formatDate(offer.scrapedAt)}
                          </p>
                        </div>
                        <a
                          className={cn(
                            buttonVariants({
                              variant:
                                isBest && offer.available
                                  ? "default"
                                  : "outline",
                            }),
                            "col-span-2 flex w-fit justify-self-end lg:col-span-1"
                          )}
                          data-ml-goal="store_click"
                          data-ml-goal-pharmacy={offer.pharmacy}
                          href={offer.url}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {offer.price == null || !offer.available
                            ? "Ver na loja"
                            : "Comprar"}
                          <ExternalLinkIcon data-icon="inline-end" />
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ) : null}
          </div>
        </div>

        <section aria-labelledby="detalhes" className="space-y-3">
          <h2 className="font-semibold tracking-tight" id="detalhes">
            Detalhes do produto
          </h2>
          <dl className="divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
            {details
              .filter(([, value]) => Boolean(value))
              .map(([label, value]) => (
                <div
                  className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[12rem_1fr]"
                  key={label}
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
          </dl>
        </section>

        <RelatedProducts
          brand={links.brand}
          ingredients={links.ingredients}
          productKey={group.key}
        />
      </div>
    </AppShell>
  )
}
