import { PHARMACY_LIST } from "@/lib/pharmacies"
import type { PharmacySlug } from "@/lib/scrapers/types"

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

export const PAGE_SIZES = [24, 36, 48] as const
export type PageSize = (typeof PAGE_SIZES)[number]
export const DEFAULT_PAGE_SIZE: PageSize = 24

export const MIN_QUERY_LENGTH = 3
export const MIN_QUERY_MESSAGE = `Digite pelo menos ${MIN_QUERY_LENGTH} letras ou números`
/**
 * Some word of the term needs this many letters or digits: "a" or "a b" would
 * match most of the catalog. Also used as the search field's `pattern`.
 */
export const QUERY_PATTERN = `.*[\\p{L}\\p{N}]{${MIN_QUERY_LENGTH},}.*`
const SEARCHABLE_QUERY = new RegExp(`^(?:${QUERY_PATTERN})$`, "u")

export function isSearchableQuery(query: string) {
  return SEARCHABLE_QUERY.test(query)
}

export type CatalogRefine = {
  view: ViewMode | null
  sort: SortOrder
  pharmacies: PharmacySlug[]
  minPrice: number | null
  maxPrice: number | null
  limit: PageSize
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
  limite?: string | string[]
}): CatalogRefine {
  const limitRaw = Number(firstParam(params.limite))
  const limit = PAGE_SIZES.includes(limitRaw as PageSize)
    ? (limitRaw as PageSize)
    : DEFAULT_PAGE_SIZE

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
    limit,
  }
}

export function parsePage(value: string | string[] | undefined) {
  const page = Number(firstParam(value))
  return Number.isInteger(page) && page > 0 ? Math.min(page, 100_000) : 1
}

export function hasActiveFilters(refine: CatalogRefine) {
  return (
    refine.pharmacies.length > 0 ||
    refine.minPrice != null ||
    refine.maxPrice != null
  )
}

export function catalogSearchHref(
  query: string,
  refine?: Partial<CatalogRefine>,
  /** Left out when the search or a filter changes, which goes back to page 1. */
  page = 1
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
  if (refine?.limit && refine.limit !== DEFAULT_PAGE_SIZE) {
    params.set("limite", String(refine.limit))
  }
  if (page > 1) params.set("pagina", String(page))
  const search = params.toString()
  return search ? `/?${search}` : "/"
}

export type PriceBin = { start: number; end: number; amount: number }

export function priceHistogram(
  prices: number[],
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

  for (const price of prices) {
    const index = Math.min(
      count - 1,
      Math.max(0, Math.floor((price - bounds.min) / width))
    )
    bins[index].amount += 1
  }

  return bins
}
