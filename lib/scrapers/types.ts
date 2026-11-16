export type PharmacySlug = "pague-menos" | "venancio" | "pacheco" | "sao-paulo" | "indiana" | "drogasmil"

export const PHARMACY_LABELS: Record<PharmacySlug, string> = {
  "pague-menos": "Pague Menos",
  venancio: "Drogaria Venancio",
  pacheco: "Drogarias Pacheco",
  "sao-paulo": "Drogaria São Paulo",
  indiana: "Farmácia Indiana",
  drogasmil: "Drogasmil",
}

export type CatalogOffer = {
  pharmacy: PharmacySlug
  productId: string
  skuId: string
  ean: string | null
  normalizedEan: string | null
  name: string
  normalizedName: string
  brand: string | null
  activeIngredient: string | null
  msRegistry: string | null
  slug: string | null
  searchText: string
  price: number | null
  listPrice: number | null
  available: boolean
  url: string
  imageUrl: string | null
  imageUrls: string[]
  category: string | null
  scrapedAt: string
}

export type ScrapeProgress = {
  pharmacy: PharmacySlug
  path: string
  page: number
  total: number
  upserted: number
}

export type ComparisonGroup = {
  key: string
  name: string
  brand: string | null
  ean: string | null
  activeIngredient: string | null
  imageUrl: string | null
  imageUrls: string[]
  offers: CatalogOffer[]
  cheapestPrice: number | null
}
