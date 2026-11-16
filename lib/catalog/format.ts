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

export function productHref(key: string) {
  return `/produto/${encodeURIComponent(key)}`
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
