import {
  bestOffers,
  collectImages,
  formatPrice,
  isInStock,
  productHref,
} from "@/lib/catalog/format"
import { catalogSearchHref } from "@/lib/catalog/refine"
import { PHARMACIES } from "@/lib/pharmacies"
import type { ComparisonGroup } from "@/lib/scrapers/types"
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site"

/** Pharmacies selling it before a product page is worth indexing. */
export const MIN_PHARMACIES_TO_INDEX = 2

/**
 * A page compares nothing when one pharmacy sells the product or no pharmacy
 * shows a price: across ~59k such products it would be thin, near-duplicate
 * content. Those stay reachable but noindexed, and out of the sitemap (see
 * listProductKeys, which applies the same rule in SQL).
 */
export function isIndexable(group: ComparisonGroup) {
  const pharmacies = new Set(group.offers.map((offer) => offer.pharmacy))
  return (
    pharmacies.size >= MIN_PHARMACIES_TO_INDEX &&
    group.offers.some((offer) => offer.price != null)
  )
}

export function productBrand(group: ComparisonGroup) {
  return group.brand ?? group.offers.find((offer) => offer.brand)?.brand ?? null
}

function joinNames(names: string[]) {
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`
    : names.join("")
}

/** Answers "how much and where" in the first sentence, the part snippets and AI answers quote. */
export function productDescription(group: ComparisonGroup) {
  const pharmacies = new Set(group.offers.map((offer) => offer.pharmacy)).size
  const compare =
    pharmacies > 1
      ? ` Compare o preço em ${pharmacies} farmácias antes de comprar.`
      : ""
  const best = bestOffers(group)
  if (group.cheapestPrice == null || best.length === 0) {
    return `Veja onde comprar ${group.name}.${compare}`
  }
  const names = joinNames([
    ...new Set(best.map((offer) => PHARMACIES[offer.pharmacy].name)),
  ])
  const price = formatPrice(group.cheapestPrice)
  return isInStock(group)
    ? `${group.name} a partir de ${price} em ${names}.${compare}`
    : `${group.name} está indisponível no momento; o último menor preço foi ${price} em ${names}.${compare}`
}

const availability = (available: boolean) =>
  available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock"

const roundPrice = (value: number) => Math.round(value * 100) / 100

function gtin(ean: string | null) {
  const digits = ean?.replace(/\D/g, "")
  return digits && [8, 12, 13, 14].includes(digits.length) ? digits : undefined
}

/**
 * A Product with an AggregateOffer, the type Google documents for pages that
 * compare one product across sellers. Only priced offers are listed, and only
 * the ones in stock when any is, so lowPrice matches the price the page shows.
 * Returns null without a price: Google rejects a Product without offers.
 */
export function productJsonLd(group: ComparisonGroup) {
  const priced = group.offers.filter((offer) => offer.price != null)
  const inStock = isInStock(group)
  const listed = inStock ? priced.filter((offer) => offer.available) : priced
  if (listed.length === 0) return null

  const prices = listed.map((offer) => offer.price!)
  const brand = productBrand(group)
  const images = collectImages(group)

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: group.name,
    url: absoluteUrl(productHref(group.key)),
    description: productDescription(group),
    image: images.length ? images : undefined,
    brand: brand ? { "@type": "Brand", name: brand } : undefined,
    gtin: gtin(group.ean),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "BRL",
      lowPrice: roundPrice(Math.min(...prices)),
      highPrice: roundPrice(Math.max(...prices)),
      offerCount: listed.length,
      availability: availability(inStock),
      offers: listed.map((offer) => ({
        "@type": "Offer",
        price: roundPrice(offer.price!),
        priceCurrency: "BRL",
        availability: availability(offer.available),
        url: offer.url,
        seller: {
          "@type": "Organization",
          name: PHARMACIES[offer.pharmacy].name,
        },
      })),
    },
  }
}

/** Mirrors the breadcrumb the product page shows. */
export function productBreadcrumbJsonLd(group: ComparisonGroup) {
  const brand = productBrand(group)
  const trail = [
    { name: "Catálogo", url: SITE_URL },
    ...(brand
      ? [{ name: brand, url: absoluteUrl(catalogSearchHref(brand)) }]
      : []),
    { name: group.name, url: absoluteUrl(productHref(group.key)) },
  ]
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

/** Names the site and its publisher, which Google uses for the site name in results. */
export function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: "pt-BR",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: absoluteUrl("/icon-512x512.png"),
      },
    ],
  }
}
