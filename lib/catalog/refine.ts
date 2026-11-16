import { cheapestAvailablePrice } from "@/lib/catalog/price"
import { PHARMACY_LIST } from "@/lib/pharmacies"
import type { ComparisonGroup, PharmacySlug } from "@/lib/scrapers/types"

export const SORT_ORDERS = [
  "preco",
  "preco-desc",
  "nome",
  "nome-desc",
  "redes",
  "redes-asc",
] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

export const SORT_LABELS: Record<SortOrder, string> = {
  preco: "Menor preço",
  "preco-desc": "Maior preço",
  nome: "A–Z",
  "nome-desc": "Z–A",
  redes: "Mais farmácias",
  "redes-asc": "Menos farmácias",
}

export const VIEW_MODES = ["lista", "grade"] as const
export type ViewMode = (typeof VIEW_MODES)[number]

export type CatalogRefine = {
  view: ViewMode | null
  sort: SortOrder
  pharmacies: PharmacySlug[]
  minPrice: number | null
  maxPrice: number | null
}

const PHARMACY_SLUGS = new Set(PHARMACY_LIST.map((pharmacy) => pharmacy.slug))

function firstParam(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? ""
}

function parsePrice(value: string | string[] | undefined) {
  const raw = firstParam(value).replace(",", ".")
  if (!raw) return null
  const price = Number(raw)
  return Number.isFinite(price) && price >= 0 ? price : null
}

export function parseCatalogRefine(params: {
  visao?: string | string[]
  ordem?: string | string[]
  rede?: string | string[]
  min?: string | string[]
  max?: string | string[]
}): CatalogRefine {
  const sortRaw = firstParam(params.ordem)
  const sort = SORT_ORDERS.includes(sortRaw as SortOrder)
    ? (sortRaw as SortOrder)
    : "preco"

  const selected = (Array.isArray(params.rede)
    ? params.rede
    : params.rede
      ? [params.rede]
      : []
  ).filter((slug): slug is PharmacySlug =>
    PHARMACY_SLUGS.has(slug as PharmacySlug)
  )

  const pharmacies = [...new Set(selected)]

  const viewRaw = firstParam(params.visao)
  const view = VIEW_MODES.includes(viewRaw as ViewMode)
    ? (viewRaw as ViewMode)
    : null

  return {
    view,
    sort,
    pharmacies:
      pharmacies.length === PHARMACY_LIST.length ? [] : pharmacies,
    minPrice: parsePrice(params.min),
    maxPrice: parsePrice(params.max),
  }
}

export function hasActiveFilters(refine: CatalogRefine) {
  return (
    refine.pharmacies.length > 0 ||
    refine.minPrice != null ||
    refine.maxPrice != null
  )
}

export function priceBounds(groups: ComparisonGroup[]) {
  const prices = groups
    .map((group) => group.cheapestPrice)
    .filter((price): price is number => price != null)

  if (prices.length === 0) return null
  return {
    min: Math.floor(Math.min(...prices)),
    max: Math.ceil(Math.max(...prices)),
  }
}

export function refineGroups(
  groups: ComparisonGroup[],
  refine: CatalogRefine
): ComparisonGroup[] {
  const filtered = groups
    .map((group) => {
      const offers =
        refine.pharmacies.length > 0
          ? group.offers.filter((offer) =>
              refine.pharmacies.includes(offer.pharmacy)
            )
          : group.offers

      const cheapestPrice = cheapestAvailablePrice(offers)

      return { ...group, offers, cheapestPrice }
    })
    .filter((group) => {
      if (group.offers.length === 0) return false
      if (
        refine.minPrice != null &&
        (group.cheapestPrice == null || group.cheapestPrice < refine.minPrice)
      ) {
        return false
      }
      if (
        refine.maxPrice != null &&
        (group.cheapestPrice == null || group.cheapestPrice > refine.maxPrice)
      ) {
        return false
      }
      return true
    })

  const byName = (a: ComparisonGroup, b: ComparisonGroup) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" })

  const byPrice = (a: ComparisonGroup, b: ComparisonGroup, desc: boolean) => {
    if (a.cheapestPrice == null) return 1
    if (b.cheapestPrice == null) return -1
    if (a.cheapestPrice !== b.cheapestPrice) {
      return desc
        ? b.cheapestPrice - a.cheapestPrice
        : a.cheapestPrice - b.cheapestPrice
    }
    return byName(a, b)
  }

  const inStock = (group: ComparisonGroup) =>
    group.offers.some((offer) => offer.available && offer.price != null)

  return [...filtered].sort((a, b) => {
    // Unavailable products always go last, whatever the chosen order.
    const availability = Number(inStock(b)) - Number(inStock(a))
    if (availability !== 0) return availability

    switch (refine.sort) {
      case "nome":
        return byName(a, b)
      case "nome-desc":
        return byName(b, a)
      case "preco-desc":
        return byPrice(a, b, true)
      case "redes":
      case "redes-asc": {
        const diff =
          refine.sort === "redes"
            ? b.offers.length - a.offers.length
            : a.offers.length - b.offers.length
        return diff !== 0 ? diff : byPrice(a, b, false)
      }
      default:
        return byPrice(a, b, false)
    }
  })
}

export function catalogSearchHref(
  query: string,
  refine?: Partial<CatalogRefine>
) {
  const params = new URLSearchParams()
  if (query) params.set("q", query)
  if (refine?.view) params.set("visao", refine.view)
  if (refine?.sort && refine.sort !== "preco") params.set("ordem", refine.sort)
  for (const pharmacy of refine?.pharmacies ?? []) {
    params.append("rede", pharmacy)
  }
  if (refine?.minPrice != null) params.set("min", String(refine.minPrice))
  if (refine?.maxPrice != null) params.set("max", String(refine.maxPrice))
  const search = params.toString()
  return search ? `/?${search}` : "/"
}

export type PriceBin = { start: number; end: number; amount: number }

export function priceHistogram(
  groups: ComparisonGroup[],
  bounds: { min: number; max: number } | null,
  maxBins = 24
): PriceBin[] {
  if (!bounds || bounds.max <= bounds.min) return []
  const count = Math.max(1, Math.min(maxBins, bounds.max - bounds.min))
  const width = (bounds.max - bounds.min) / count
  const bins: PriceBin[] = Array.from({ length: count }, (_, index) => ({
    start: bounds.min + index * width,
    end: bounds.min + (index + 1) * width,
    amount: 0,
  }))

  for (const group of groups) {
    if (group.cheapestPrice == null) continue
    const index = Math.min(
      count - 1,
      Math.max(0, Math.floor((group.cheapestPrice - bounds.min) / width))
    )
    bins[index].amount += 1
  }

  return bins
}
