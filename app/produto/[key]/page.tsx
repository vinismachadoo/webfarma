import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ExternalLinkIcon } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { PharmacyLogo } from "@/components/pharmacy-logo"
import { ProductGallery } from "@/components/product-gallery"
import { MobileSearch, SiteHeader } from "@/components/site-header"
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
  cheapestOffer,
  collectImages,
  discountPercent,
  formatPrice,
} from "@/lib/catalog/format"
import { catalogSearchHref } from "@/lib/catalog/refine"
import { getProductGroup } from "@/lib/db/catalog"
import { PHARMACIES } from "@/lib/pharmacies"
import { cn } from "@/lib/utils"

function decodeKey(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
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
  const group = await getProductGroup(decodeKey(key))
  return { title: group?.name ?? "Produto não encontrado" }
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ key: string }>
}) {
  const { key } = await params
  const group = await getProductGroup(decodeKey(key))
  if (!group) notFound()

  const images = collectImages(group)
  const best = cheapestOffer(group)
  const inStock = group.offers.some(
    (offer) => offer.available && offer.price != null
  )
  const bestOffers = group.offers.filter(
    (offer) =>
      offer.price != null &&
      offer.price === group.cheapestPrice &&
      (offer.available || !inStock)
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
    ...new Set(group.offers.map((offer) => offer.category).filter(Boolean)),
  ] as string[]
  const msRegistry = group.offers.find((offer) => offer.msRegistry)?.msRegistry
  const brand =
    group.brand ?? group.offers.find((offer) => offer.brand)?.brand ?? null

  const details: Array<[string, string | null]> = [
    ["Marca", brand],
    ["Princípio ativo", group.activeIngredient],
    ["EAN", group.ean],
    ["Registro MS", msRegistry ?? null],
    ["Categorias", categories.length ? categories.join(" · ") : null],
  ]

  return (
    <AppShell header={<SiteHeader />}>
      <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6">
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
                  <BreadcrumbLink href={catalogSearchHref(brand)}>
                    {brand}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            ) : null}
            <BreadcrumbItem>
              <BreadcrumbPage className="line-clamp-1">{group.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
          <ProductGallery
            alt={group.name}
            images={images}
            unavailable={!inStock}
          />

          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {brand ? <Badge variant="secondary">{brand}</Badge> : null}
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-pretty sm:text-3xl">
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
                    "text-3xl font-semibold tracking-tight tabular-nums",
                    !inStock && "text-muted-foreground"
                  )}
                >
                  {formatPrice(group.cheapestPrice)}
                </p>
                {!inStock ? <Badge variant="outline">Indisponível</Badge> : null}
                {best?.listPrice &&
                best.price != null &&
                best.listPrice > best.price ? (
                  <p className="text-sm text-muted-foreground line-through tabular-nums">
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
              ) : null}
              {bestOffers.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {bestOffers.map((offer) => (
                    <a
                      className={buttonVariants({
                        size: "lg",
                        variant: inStock ? "default" : "outline",
                      })}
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

            <section aria-labelledby="ofertas" className="space-y-3">
              <h2 className="text-lg font-semibold tracking-tight" id="ofertas">
                Preço em cada farmácia
              </h2>
              <ul className="space-y-2">
                {group.offers.map((offer) => {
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
                        "flex flex-wrap items-center gap-3 rounded-xl p-3 ring-1 ring-foreground/10",
                        isBest ? "bg-muted" : "bg-card"
                      )}
                      key={`${offer.pharmacy}-${offer.skuId}`}
                    >
                      <PharmacyLogo size="md" slug={offer.pharmacy} />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                          <span translate="no">{pharmacy.name}</span>
                          {isBest ? (
                            <Badge className="border-transparent bg-primary/15 text-primary">
                              Menor preço
                            </Badge>
                          ) : null}
                          {!offer.available || offer.price == null ? (
                            <Badge variant="outline">Indisponível</Badge>
                          ) : null}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {extra != null ? `${formatPrice(extra)} a mais · ` : ""}
                          atualizado em {formatDate(offer.scrapedAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={cn(
                            "text-lg font-semibold tabular-nums",
                            isBest && "text-primary"
                          )}
                        >
                          {formatPrice(offer.price)}
                        </p>
                        {offer.listPrice &&
                        offer.price &&
                        offer.listPrice > offer.price ? (
                          <p className="text-xs text-muted-foreground tabular-nums">
                            <span className="line-through">
                              {formatPrice(offer.listPrice)}
                            </span>
                            {discount ? ` · -${discount}%` : null}
                          </p>
                        ) : null}
                      </div>
                      <a
                        className={buttonVariants({
                          variant:
                            isBest && offer.available ? "default" : "outline",
                        })}
                        href={offer.url}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {offer.price == null || !offer.available ? "Ver na loja" : "Comprar"}
                        <ExternalLinkIcon data-icon="inline-end" />
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>
        </div>

        <section aria-labelledby="detalhes" className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight" id="detalhes">
            Detalhes do produto
          </h2>
          <dl className="divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
            {details
              .filter((row): row is [string, string] => Boolean(row[1]))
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
      </div>
    </AppShell>
  )
}
