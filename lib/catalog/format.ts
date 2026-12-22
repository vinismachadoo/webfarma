import type { CatalogOffer, ComparisonGroup } from "@/lib/scrapers/types"

export function formatPrice(value: number | null) {
  if (value == null) return "Indisponível"
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export function discountPercent(offer: Pick<CatalogOffer, "price" | "listPrice">) {
  if (!offer.price || !offer.listPrice || offer.listPrice <= offer.price) {
    return null
  }
  return Math.round((1 - offer.price / offer.listPrice) * 100)
}

export function cheapestOffer(group: ComparisonGroup) {
  return (
    group.offers.find((offer) => offer.available && offer.price != null) ??
    group.offers.find((offer) => offer.price != null) ??
    group.offers[0] ??
    null
  )
}

export function isInStock(group: ComparisonGroup) {
  return group.offers.some((offer) => offer.available && offer.price != null)
}

/** The offers selling at the group's lowest price: in stock ones, unless none is. */
export function bestOffers(group: ComparisonGroup) {
  const inStock = isInStock(group)
  return group.offers.filter(
    (offer) =>
      offer.price != null &&
      offer.price === group.cheapestPrice &&
      (offer.available || !inStock)
  )
}

export function productHref(key: string) {
  return `/produto/${encodeURIComponent(key)}`
}

/** A brand page; slugs come from brandSlug, so they need no encoding. */
export function brandHref(slug: string, page = 1) {
  return page > 1 ? `/marca/${slug}?pagina=${page}` : `/marca/${slug}`
}

export function collectImages(group: ComparisonGroup) {
  return [
    ...new Set(
      [
        group.imageUrl,
        ...group.imageUrls,
        ...group.offers.flatMap((offer) =>
          offer.imageUrls.length
            ? offer.imageUrls
            : offer.imageUrl
              ? [offer.imageUrl]
              : []
        ),
      ].filter((url): url is string => Boolean(url))
    ),
  ]
}
