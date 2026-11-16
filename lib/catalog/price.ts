import type { CatalogOffer } from "@/lib/scrapers/types"

/** Cheapest price among offers in stock; falls back to any listed price. */
export function cheapestAvailablePrice(offers: CatalogOffer[]) {
  const pick = (list: CatalogOffer[]) =>
    list.reduce<number | null>(
      (min, offer) =>
        offer.price != null && (min == null || offer.price < min)
          ? offer.price
          : min,
      null
    )
  return pick(offers.filter((offer) => offer.available)) ?? pick(offers)
}
