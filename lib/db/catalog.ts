import fs from "node:fs"
import path from "node:path"
import { Pool, type PoolClient } from "pg"
import { baseKey } from "@/lib/catalog/grouping"
import { INDEXABLE_PRODUCT_SQL } from "@/lib/catalog/indexing"
import { brandSlug, ingredientSlugs } from "@/lib/catalog/normalize"
import { cheapestAvailablePrice } from "@/lib/catalog/price"
import {
  isSearchableQuery,
  priceHistogram,
  type PriceBin,
} from "@/lib/catalog/refine"
import { regroupAffected, type RegroupSeeds } from "@/lib/db/product-keys"
import { SCHEMA_SQL } from "@/lib/db/schema"
import {
  PARTIAL_MATCH,
  TEXT_MATCH,
  searchSql,
  type SearchParams,
} from "@/lib/db/search"
import type { CatalogOffer, ComparisonGroup, PharmacySlug } from "@/lib/scrapers/types"

function loadEnvLocal() {
  if (process.env.DATABASE_URL) return
  const envPath = path.join(process.cwd(), ".env.local")
  if (!fs.existsSync(envPath)) return
  const raw = fs.readFileSync(envPath, "utf8")
  for (const line of raw.split("\n")) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim())
    if (!match) continue
    const [, key, value] = match
    if (!(key in process.env)) {
      process.env[key] = value.replace(/^"(.*)"$/, "$1")
    }
  }
}

loadEnvLocal()

let pool: Pool | null = null
let schemaReady: Promise<void> | null = null

export function getPool() {
  if (pool) return pool
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    throw new Error("DATABASE_URL não definida (verifique .env.local)")
  }
  pool = new Pool({ connectionString })
  return pool
}

async function getDb() {
  const db = getPool()
  if (!schemaReady) {
    schemaReady = db.query(SCHEMA_SQL).then(() => undefined)
  }
  await schemaReady
  return db
}

export async function upsertOffers(offers: CatalogOffer[]) {
  if (offers.length === 0) return
  const pool = await getDb()
  const db = await pool.connect()
  try {
    await db.query("BEGIN")
    await writeOffers(db, offers)
    await db.query("COMMIT")
  } catch (error) {
    await db.query("ROLLBACK")
    throw error
  } finally {
    db.release()
  }
}

const nullIfEmpty = <T,>(list: T[]) => (list.length ? list : null)

async function writeOffers(db: PoolClient, offers: CatalogOffer[]) {
  const keys = offers.map((o) => `${o.pharmacy}:${o.skuId}`)
  const existing = await db.query(
    `SELECT pharmacy, sku_id, price, list_price, normalized_ean, normalized_name,
       ms_registry, product_key FROM offers
     WHERE (pharmacy, sku_id) IN (SELECT unnest($1::text[]), unnest($2::text[]))`,
    [offers.map((o) => o.pharmacy), offers.map((o) => o.skuId)]
  )
  const previous = new Map(
    existing.rows.map((row) => [
      `${row.pharmacy}:${row.sku_id}`,
      {
        price: row.price as number | null,
        listPrice: row.list_price as number | null,
        normalizedEan: row.normalized_ean as string | null,
        normalizedName: (row.normalized_name ?? "") as string,
        msRegistry: row.ms_registry as string | null,
        productKey: row.product_key as string | null,
      },
    ])
  )

  // Most writes only change prices. Regrouping runs when an offer is new, has no
  // product key yet, or changed what identifies its product.
  const seeds: RegroupSeeds = {
    productKeys: new Set(),
    baseKeys: new Set(),
    registries: new Set(),
  }
  offers.forEach((offer, i) => {
    const prev = previous.get(keys[i])
    const same =
      prev?.productKey != null &&
      prev.normalizedEan === offer.normalizedEan &&
      prev.normalizedName === offer.normalizedName &&
      prev.msRegistry === offer.msRegistry
    if (same) return
    for (const version of [offer, prev]) {
      if (!version) continue
      seeds.baseKeys.add(baseKey({ ...version, pharmacy: offer.pharmacy }))
      if (version.msRegistry) seeds.registries.add(version.msRegistry)
    }
    if (prev?.productKey) seeds.productKeys.add(prev.productKey)
  })
  const regroup = seeds.baseKeys.size > 0
  // Taken before writing any row, so two regroupings never wait on each other.
  if (regroup) {
    await db.query("SELECT pg_advisory_xact_lock(hashtext('product_key'))")
  }

  const columns = [
    "pharmacy", "product_id", "sku_id", "ean", "normalized_ean", "name",
    "normalized_name", "brand", "active_ingredient", "ms_registry", "slug",
    "search_text", "price", "list_price", "available", "url", "image_url",
    "image_urls", "category", "scraped_at", "brand_slug", "ingredient_slugs",
  ]

  const values: unknown[] = []
  const rows: string[] = []
  offers.forEach((offer, i) => {
    const base = i * columns.length
    rows.push(`(${columns.map((_, j) => `$${base + j + 1}`).join(", ")})`)
    values.push(
      offer.pharmacy,
      offer.productId,
      offer.skuId,
      offer.ean,
      offer.normalizedEan,
      offer.name,
      offer.normalizedName,
      offer.brand,
      offer.activeIngredient,
      offer.msRegistry,
      offer.slug,
      offer.searchText,
      offer.price,
      offer.listPrice,
      offer.available,
      offer.url,
      offer.imageUrl,
      JSON.stringify(offer.imageUrls ?? []),
      offer.category,
      offer.scrapedAt,
      brandSlug(offer.brand),
      nullIfEmpty(ingredientSlugs(offer.activeIngredient))
    )
  })

  await db.query(
    `
      INSERT INTO offers (${columns.join(", ")})
      VALUES ${rows.join(", ")}
      ON CONFLICT (pharmacy, sku_id) DO UPDATE SET
        product_id = EXCLUDED.product_id,
        ean = EXCLUDED.ean,
        normalized_ean = EXCLUDED.normalized_ean,
        name = EXCLUDED.name,
        normalized_name = EXCLUDED.normalized_name,
        brand = EXCLUDED.brand,
        active_ingredient = EXCLUDED.active_ingredient,
        ms_registry = EXCLUDED.ms_registry,
        slug = EXCLUDED.slug,
        search_text = EXCLUDED.search_text,
        price = EXCLUDED.price,
        list_price = EXCLUDED.list_price,
        available = EXCLUDED.available,
        url = EXCLUDED.url,
        image_url = EXCLUDED.image_url,
        image_urls = EXCLUDED.image_urls,
        category = EXCLUDED.category,
        scraped_at = EXCLUDED.scraped_at,
        brand_slug = EXCLUDED.brand_slug,
        ingredient_slugs = EXCLUDED.ingredient_slugs
    `,
    values
  )

  if (regroup) await regroupAffected(db, seeds)

  const historyRows: string[] = []
  const historyValues: unknown[] = []
  offers.forEach((offer, i) => {
    const prev = previous.get(keys[i])
    const changed = !prev || prev.price !== offer.price || prev.listPrice !== offer.listPrice
    if (!changed) return
    const base = historyValues.length
    historyRows.push(`($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5})`)
    historyValues.push(offer.pharmacy, offer.skuId, offer.price, offer.listPrice, offer.scrapedAt)
  })

  if (historyRows.length > 0) {
    await db.query(
      `INSERT INTO price_history (pharmacy, sku_id, price, list_price, scraped_at) VALUES ${historyRows.join(", ")}`,
      historyValues
    )
  }
}

function toTsQuery(query: string) {
  return query
    .trim()
    .split(/\s+/)
    .map((term) => `${term.replace(/[^\p{L}\p{N}-]+/gu, "")}:*`)
    .filter((term) => term !== ":*")
    .join(" & ")
}

export type CatalogSearch = {
  /** Products of the requested page only, already filtered and sorted. */
  groups: ComparisonGroup[]
  /** Products found by the term, before any filter. */
  matches: number
  /** Products left after the filters, across all pages. */
  total: number
  page: number
  pageCount: number
  bounds: { min: number; max: number } | null
  bins: PriceBin[]
}

type SearchRow = {
  matches: number
  total: number
  page: number
  min_price: number | null
  max_price: number | null
  prices: number[]
  rows: Array<{ key: string; name: string }>
}

export async function searchCatalog(
  query: string,
  { sort, pharmacies, minPrice, maxPrice, limit }: SearchParams,
  page = 1
): Promise<CatalogSearch> {
  const nothing: CatalogSearch = {
    groups: [],
    matches: 0,
    total: 0,
    page: 1,
    pageCount: 1,
    bounds: null,
    bins: [],
  }
  const trimmed = query.trim()
  // Too broad to be worth a query.
  if (!isSearchableQuery(trimmed)) return nothing
  const db = await getDb()

  const run = async (match: string, term: string) => {
    const result = await db.query<SearchRow>(searchSql(match, sort), [
      term,
      pharmacies,
      minPrice,
      maxPrice,
      page,
      limit,
    ])
    return result.rows[0]
  }

  const tsQuery = toTsQuery(trimmed)
  let found = tsQuery ? await run(TEXT_MATCH, tsQuery) : null
  // Partial text search, only when the full-text one finds nothing at all.
  if (!found?.matches) {
    found = await run(PARTIAL_MATCH, `%${trimmed}%`)
  }

  if (!found.matches) return nothing

  const bounds =
    found.min_price != null && found.max_price != null
      ? {
          min: Math.floor(found.min_price),
          max: Math.ceil(found.max_price),
        }
      : null

  return {
    groups: await loadPage(found.rows, pharmacies),
    matches: found.matches,
    total: found.total,
    page: found.page,
    pageCount: Math.max(1, Math.ceil(found.total / limit)),
    bounds,
    bins: priceHistogram(found.prices, bounds),
  }
}

/** Full data of one page of products, keeping the order of the rows. */
async function loadPage(
  rows: Array<{ key: string; name?: string }>,
  pharmacies: PharmacySlug[]
): Promise<ComparisonGroup[]> {
  if (rows.length === 0) return []
  const db = await getDb()
  const result = await db.query(
    `SELECT * FROM offers
     WHERE product_key = ANY($1::text[])
       AND (cardinality($2::text[]) = 0 OR pharmacy = ANY($2::text[]))
     ORDER BY available DESC, price ASC NULLS LAST, id`,
    [rows.map((row) => row.key), pharmacies]
  )
  const byKey = new Map<string, CatalogOffer[]>()
  for (const row of result.rows) {
    const key = String(row.product_key)
    const offers = byKey.get(key) ?? []
    offers.push(rowToOffer(row))
    byKey.set(key, offers)
  }

  return rows.flatMap(({ key, name }) => {
    const offers = byKey.get(key)
    if (!offers) return []
    // The name the search sorted by, so the card matches its position.
    return [name ? { ...buildGroup(key, offers), name } : buildGroup(key, offers)]
  })
}

/** Expects the offers sorted: in stock first, then by price. */
function buildGroup(key: string, offers: CatalogOffer[]): ComparisonGroup {
  const first = <T,>(pick: (offer: CatalogOffer) => T | null) =>
    offers.map(pick).find(Boolean) ?? null
  const imageUrls: string[] = []
  for (const offer of offers) mergeImageUrls(imageUrls, offer)

  return {
    key,
    name: offers[0].name,
    brand: first((offer) => offer.brand),
    ean: first((offer) => offer.ean),
    activeIngredient: first((offer) => offer.activeIngredient),
    imageUrl: first((offer) => offer.imageUrl),
    imageUrls,
    offers,
    cheapestPrice: cheapestAvailablePrice(offers),
  }
}

export async function countOffers() {
  const db = await getDb()
  const result = await db.query(`SELECT COUNT(*) as count FROM offers`)
  return Number(result.rows[0].count)
}

export async function countOffersByPharmacy() {
  const db = await getDb()
  const result = await db.query(
    `SELECT pharmacy, COUNT(*) as count FROM offers GROUP BY pharmacy ORDER BY pharmacy`
  )
  return result.rows.map((row) => ({
    pharmacy: row.pharmacy as PharmacySlug,
    count: Number(row.count),
  }))
}

function uniqueImageUrls(offer: CatalogOffer) {
  return [
    ...new Set(
      [offer.imageUrl, ...offer.imageUrls].filter(
        (url): url is string => Boolean(url)
      )
    ),
  ]
}

function mergeImageUrls(target: string[], offer: CatalogOffer) {
  for (const url of uniqueImageUrls(offer)) {
    if (!target.includes(url)) target.push(url)
  }
}

function parseImageUrls(raw: unknown, fallback: unknown) {
  if (Array.isArray(raw)) {
    return raw.filter((item): item is string => typeof item === "string")
  }
  if (typeof raw === "string" && raw.length > 0) {
    try {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string")
      }
    } catch {
      return fallback ? [String(fallback)] : []
    }
  }
  return typeof fallback === "string" && fallback ? [fallback] : []
}

function rowToOffer(row: Record<string, unknown>): CatalogOffer {
  return {
    pharmacy: row.pharmacy as CatalogOffer["pharmacy"],
    productId: String(row.product_id),
    skuId: String(row.sku_id),
    ean: (row.ean as string | null) ?? null,
    normalizedEan: (row.normalized_ean as string | null) ?? null,
    name: String(row.name),
    normalizedName: String(row.normalized_name ?? ""),
    brand: (row.brand as string | null) ?? null,
    activeIngredient: (row.active_ingredient as string | null) ?? null,
    msRegistry: (row.ms_registry as string | null) ?? null,
    slug: (row.slug as string | null) ?? null,
    searchText: String(row.search_text ?? ""),
    price: row.price == null ? null : Number(row.price),
    listPrice: row.list_price == null ? null : Number(row.list_price),
    available: Boolean(row.available),
    url: String(row.url),
    imageUrl: (row.image_url as string | null) ?? null,
    imageUrls: parseImageUrls(row.image_urls, row.image_url),
    category: (row.category as string | null) ?? null,
    scrapedAt: String(row.scraped_at),
  }
}

/**
 * One sitemap shard: the indexable product keys whose hash falls in `shard`,
 * with the last time any of their offers was scraped. Hashing keeps each
 * product in the same shard as new ones arrive.
 */
export async function listProductKeys(shard: number, shards: number) {
  const db = await getDb()
  const result = await db.query(
    `SELECT product_key, MAX(scraped_at) AS updated_at FROM offers
     WHERE product_key IS NOT NULL
       AND mod(abs(hashtext(product_key)::bigint), $2) = $1
     GROUP BY product_key
     HAVING ${INDEXABLE_PRODUCT_SQL}
     ORDER BY product_key
     LIMIT 50000`,
    [shard, shards]
  )
  return result.rows.map((row) => ({
    key: String(row.product_key),
    updatedAt: new Date(row.updated_at as string),
  }))
}

/** Accepts the product key, or the EAN/name of any of its offers. */
export async function getProductGroup(key: string): Promise<ComparisonGroup | null> {
  const db = await getDb()
  const select = (where: string) =>
    db.query(
      `SELECT * FROM offers WHERE product_key = ${where}
       ORDER BY available DESC, price ASC NULLS LAST, id`,
      [key]
    )

  let result = await select("$1")
  if (result.rows.length === 0) {
    result = await select(`(
      SELECT product_key FROM offers
      WHERE normalized_ean = $1 OR (normalized_ean IS NULL AND normalized_name = $1)
      LIMIT 1
    )`)
  }
  if (result.rows.length === 0) return null

  return buildGroup(
    String(result.rows[0].product_key),
    result.rows.map(rowToOffer)
  )
}

export type BrandPage = {
  slug: string
  /** The most common spelling across stores. */
  name: string
  /** Indexable products (see lib/catalog/indexing.ts). */
  products: number
  pharmacies: number
  minPrice: number | null
  maxPrice: number | null
  updatedAt: string
  /** The pharmacy with the lowest price on the most products, ties included. */
  topPharmacy: PharmacySlug | null
  topPharmacyWins: number
}

function rowToBrandPage(row: Record<string, unknown>): BrandPage {
  return {
    slug: String(row.slug),
    name: String(row.name),
    products: Number(row.products),
    pharmacies: Number(row.pharmacies),
    minPrice: row.min_price == null ? null : Number(row.min_price),
    maxPrice: row.max_price == null ? null : Number(row.max_price),
    updatedAt: new Date(row.updated_at as string).toISOString(),
    topPharmacy: (row.top_pharmacy as PharmacySlug | null) ?? null,
    topPharmacyWins: Number(row.top_pharmacy_wins ?? 0),
  }
}

export async function getBrandPage(slug: string) {
  const db = await getDb()
  const result = await db.query(`SELECT * FROM brand_pages WHERE slug = $1`, [
    slug,
  ])
  return result.rows[0] ? rowToBrandPage(result.rows[0]) : null
}

/** Brand pages with at least `minProducts` products, by name or by size. */
export async function listBrandPages({
  minProducts,
  order,
  limit,
}: {
  minProducts: number
  order: "name" | "products"
  limit?: number
}) {
  const db = await getDb()
  const result = await db.query(
    `SELECT * FROM brand_pages
     WHERE products >= $1
     ORDER BY ${order === "name" ? "lower(name), slug" : "products DESC, slug"}
     LIMIT $2`,
    [minProducts, limit ?? null]
  )
  return result.rows.map(rowToBrandPage)
}

/**
 * One page of a brand's indexable products: the most compared first, then the
 * cheapest. Counts every offer of a product, not only those naming the brand.
 */
export async function listBrandProducts(
  slug: string,
  page: number,
  limit: number
) {
  const db = await getDb()
  const result = await db.query(
    `SELECT product_key AS key FROM offers
     WHERE product_key IN (SELECT product_key FROM offers WHERE brand_slug = $1)
     GROUP BY product_key
     HAVING ${INDEXABLE_PRODUCT_SQL}
     ORDER BY COUNT(DISTINCT pharmacy) DESC,
       COALESCE(MIN(price) FILTER (WHERE available), MIN(price)),
       product_key
     LIMIT $2 OFFSET $3`,
    [slug, limit, (page - 1) * limit]
  )
  return loadPage(
    result.rows.map((row) => ({ key: String(row.key) })),
    []
  )
}

/** Recomputes the views derived from the offers. Run after each scrape. */
export async function refreshCatalogViews() {
  const db = await getDb()
  await db.query(`REFRESH MATERIALIZED VIEW CONCURRENTLY brand_pages`)
}
