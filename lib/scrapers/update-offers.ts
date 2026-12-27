import {
  listStoreProducts,
  markUnavailable,
  updatePrices,
} from "@/lib/db/catalog"
import {
  mapVtexProduct,
  VtexCatalogClient,
  type VtexStore,
} from "@/lib/scrapers/vtex"

const BATCH = 50
// Stores drop up to ~20% of what we have. Far more than that missing means the
// API is answering wrong, not that the products are gone.
const MAX_MISSING = 0.4

type UpdateOptions = {
  maxProducts?: number
  onProgress?: (done: number, total: number, updated: number) => void
}

/** Refreshes price and availability of the offers we already have of a store. */
export async function updateStoreOffers(
  store: VtexStore,
  { maxProducts, onProgress }: UpdateOptions = {}
) {
  const client = new VtexCatalogClient(store)
  const products = await listStoreProducts(store.slug, maxProducts)
  const missing: string[] = []
  let asked = 0
  let updated = 0

  for (let start = 0; start < products.length; start += BATCH) {
    const batch = products.slice(start, start + BATCH)
    const found = await client.productsByIds(batch.map((p) => p.productId))
    const scrapedAt = new Date().toISOString()
    const offers = found.flatMap((p) => mapVtexProduct(store, p, scrapedAt))
    updated += await updatePrices(offers)

    const seen = new Set(offers.map((offer) => offer.skuId))
    const skuIds = batch.flatMap((p) => p.skuIds)
    asked += skuIds.length
    missing.push(...skuIds.filter((id) => !seen.has(id)))
    onProgress?.(start + batch.length, products.length, updated)
  }

  // Marked only at the end, once the whole run shows the API can be trusted.
  if (asked >= BATCH && missing.length > asked * MAX_MISSING) {
    throw new Error(
      `${missing.length} de ${asked} ofertas não vieram da loja: nada marcado como indisponível`
    )
  }
  await markUnavailable(store.slug, missing, new Date().toISOString())

  return { updated, unavailable: missing.length }
}
