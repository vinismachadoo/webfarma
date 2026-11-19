import { upsertOffers } from "@/lib/db/catalog"
import {
  categorySearchPath,
  flattenCategoryLeaves,
  mapVtexProduct,
  VtexCatalogClient,
  type VtexProduct,
  type VtexStore,
} from "@/lib/scrapers/vtex"
import type { CatalogOffer, ScrapeProgress } from "@/lib/scrapers/types"

export type ScrapeOptions = {
  query?: string
  category?: string
  full?: boolean
  maxProducts?: number
  onProgress?: (progress: ScrapeProgress) => void
}

export async function scrapeVtexStore(store: VtexStore, options: ScrapeOptions = {}) {
  const client = new VtexCatalogClient(store)
  const scrapedAt = new Date().toISOString()
  const seen = new Set<string>()
  let upserted = 0

  const persist = async (products: VtexProduct[]) => {
    const offers: CatalogOffer[] = []

    for (const product of products) {
      for (const offer of mapVtexProduct(store, product, scrapedAt)) {
        const key = `${offer.pharmacy}:${offer.skuId}`
        if (seen.has(key)) continue
        seen.add(key)
        offers.push(offer)
      }
    }

    if (offers.length === 0) return 0
    await upsertOffers(offers)
    upserted += offers.length
    return offers.length
  }

  const report = (path: string, page: number, total: number) => {
    options.onProgress?.({
      pharmacy: store.slug,
      path,
      page,
      total,
      upserted,
    })
  }

  if (options.query) {
    for await (const page of client.paginateQuery(options.query)) {
      await persist(page.products)
      report(`query:${options.query}`, page.page, page.total)
      if (options.maxProducts && upserted >= options.maxProducts) break
    }
    return { pharmacy: store.slug, upserted, scrapedAt }
  }

  const paths = options.category
    ? [await resolveCategoryPath(client, options.category)]
    : options.full
      ? await fullCatalogPaths(client, store)
      : []

  if (paths.length === 0) {
    throw new Error("Informe --query, --category ou --full")
  }

  for (const path of paths) {
    for await (const page of client.paginatePath(path)) {
      await persist(page.products)
      report(page.path, page.page, page.total)
      if (options.maxProducts && upserted >= options.maxProducts) {
        return { pharmacy: store.slug, upserted, scrapedAt }
      }
    }
  }

  return { pharmacy: store.slug, upserted, scrapedAt }
}

/** Re-fetches one product's current price/availability and saves it, for live search refreshes. */
export async function refreshVtexProduct(
  store: VtexStore,
  productId: string
): Promise<CatalogOffer[]> {
  const client = new VtexCatalogClient(store, 0)
  const product = await client.productById(productId)
  if (!product) return []

  const scrapedAt = new Date().toISOString()
  const offers = mapVtexProduct(store, product, scrapedAt)
  if (offers.length > 0) await upsertOffers(offers)
  return offers
}

async function resolveCategoryPath(client: VtexCatalogClient, category: string) {
  if (category.includes("/")) return category

  for (const key of ["category-1", "category-2", "category-3"] as const) {
    const result = await client.searchPath(`${key}/${category}`, 1)
    if (result.recordsFiltered > 0) return `${key}/${category}`
  }

  return `category-1/${category}`
}

async function fullCatalogPaths(client: VtexCatalogClient, store: VtexStore) {
  const tree = await client.categoryTree(3)
  const skip = new Set(store.skipCategorySlugs ?? [])
  const leaves = flattenCategoryLeaves(tree)
  const sources = leaves.length > 0 ? leaves : tree

  const paths = sources
    .map((category) => categorySearchPath(category.url))
    .filter((path) => {
      const slugs = path.split("/").filter((_, index) => index % 2 === 1)
      return slugs.every((slug) => !skip.has(slug))
    })

  return [...new Set(paths)]
}
