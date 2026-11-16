import fs from "node:fs"
import path from "node:path"
import { Pool } from "pg"
import { cheapestAvailablePrice } from "@/lib/catalog/price"
import { SCHEMA_SQL } from "@/lib/db/schema"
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
  const db = await getDb()

  const keys = offers.map((o) => `${o.pharmacy}:${o.skuId}`)
  const existing = await db.query(
    `SELECT pharmacy, sku_id, price, list_price FROM offers
     WHERE (pharmacy, sku_id) IN (SELECT unnest($1::text[]), unnest($2::text[]))`,
    [offers.map((o) => o.pharmacy), offers.map((o) => o.skuId)]
  )
  const previous = new Map(
    existing.rows.map((row) => [
      `${row.pharmacy}:${row.sku_id}`,
      { price: row.price as number | null, listPrice: row.list_price as number | null },
    ])
  )

  const columns = [
    "pharmacy", "product_id", "sku_id", "ean", "normalized_ean", "name",
    "normalized_name", "brand", "active_ingredient", "ms_registry", "slug",
    "search_text", "price", "list_price", "available", "url", "image_url",
    "image_urls", "category", "scraped_at",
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
      offer.scrapedAt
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
        scraped_at = EXCLUDED.scraped_at
    `,
    values
  )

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

export type SearchResult = CatalogOffer & { id: number }

function toTsQuery(query: string) {
  return query
    .trim()
    .split(/\s+/)
    .map((term) => `${term.replace(/[^\p{L}\p{N}-]+/gu, "")}:*`)
    .filter((term) => term !== ":*")
    .join(" & ")
}

export async function searchOffers(query: string, limit = 80): Promise<SearchResult[]> {
  const db = await getDb()
  const trimmed = query.trim()
  if (!trimmed) return []

  const tsQuery = toTsQuery(trimmed)
  if (tsQuery) {
    const result = await db.query(
      `
        SELECT *
        FROM offers
        WHERE search_vector @@ to_tsquery('portuguese', $1)
        ORDER BY price IS NULL, price ASC
        LIMIT $2
      `,
      [tsQuery, limit]
    )
    if (result.rows.length > 0) return result.rows.map(rowToOffer)
  }

  const like = `%${trimmed}%`
  const fallback = await db.query(
    `
      SELECT *
      FROM offers
      WHERE name ILIKE $1 OR brand ILIKE $1 OR active_ingredient ILIKE $1
        OR ean ILIKE $1 OR search_text ILIKE $1 OR slug ILIKE $1 OR category ILIKE $1
      ORDER BY price IS NULL, price ASC
      LIMIT $2
    `,
    [like, limit]
  )
  return fallback.rows.map(rowToOffer)
}

export async function searchCompared(query: string, limit = 80): Promise<ComparisonGroup[]> {
  const matches = await searchOffers(query, limit)
  if (matches.length === 0) return []

  return groupOffers(await expandRelated(matches))
}

function isRealMsRegistry(value: string | null): value is string {
  return Boolean(value) && /^\d{9,13}$/.test(value!) && !/^0+$/.test(value!)
}

function groupOffers(offers: Iterable<CatalogOffer>): ComparisonGroup[] {
  const list = [...offers]
  const parent = list.map((_, index) => index)
  const find = (index: number): number => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]]
      index = parent[index]
    }
    return index
  }
  // An MS registry only identifies a product when it is a real registry
  // number (not "ISENTO"/zeros) and no single pharmacy sells several distinct
  // products under it (registries are sometimes shared by a whole product line).
  const keysByMs = new Map<string, Map<string, Set<string>>>()
  for (const offer of list) {
    if (!isRealMsRegistry(offer.msRegistry)) continue
    const byPharmacy = keysByMs.get(offer.msRegistry) ?? new Map()
    const keys = byPharmacy.get(offer.pharmacy) ?? new Set<string>()
    keys.add(offer.normalizedEan ?? offer.normalizedName)
    byPharmacy.set(offer.pharmacy, keys)
    keysByMs.set(offer.msRegistry, byPharmacy)
  }
  const usableMs = (registry: string | null): registry is string =>
    isRealMsRegistry(registry) &&
    [...(keysByMs.get(registry)?.values() ?? [])].every((keys) => keys.size === 1)

  const firstByToken = new Map<string, number>()
  list.forEach((offer, index) => {
    const tokens = [
      `k:${offer.normalizedEan ?? offer.normalizedName}`,
      ...(usableMs(offer.msRegistry) ? [`ms:${offer.msRegistry}`] : []),
    ]
    for (const token of tokens) {
      const seen = firstByToken.get(token)
      if (seen === undefined) firstByToken.set(token, index)
      else parent[find(index)] = find(seen)
    }
  })

  const groups = new Map<number, ComparisonGroup>()

  list.forEach((offer, index) => {
    const root = find(index)
    const current = groups.get(root)

    if (!current) {
      groups.set(root, {
        key: offer.normalizedEan ?? offer.normalizedName,
        name: offer.name,
        brand: offer.brand,
        ean: offer.ean,
        activeIngredient: offer.activeIngredient,
        imageUrl: offer.imageUrl,
        imageUrls: uniqueImageUrls(offer),
        offers: [offer],
        cheapestPrice: null,
      })
      return
    }

    current.offers.push(offer)
    if (offer.normalizedEan && (!current.ean || offer.normalizedEan < current.key)) {
      current.key = offer.normalizedEan
    }
    if (!current.ean && offer.ean) current.ean = offer.ean
    if (!current.brand && offer.brand) current.brand = offer.brand
    if (!current.activeIngredient && offer.activeIngredient) {
      current.activeIngredient = offer.activeIngredient
    }
    if (!current.imageUrl && offer.imageUrl) current.imageUrl = offer.imageUrl
    mergeImageUrls(current.imageUrls, offer)
  })

  return [...groups.values()]
    .map((group) => ({
      ...group,
      cheapestPrice: cheapestAvailablePrice(group.offers),
      offers: group.offers.sort((a, b) => {
        if (a.available !== b.available) return a.available ? -1 : 1
        if (a.price == null) return 1
        if (b.price == null) return -1
        return a.price - b.price
      }),
    }))
    .sort((a, b) => {
      if (a.cheapestPrice == null) return 1
      if (b.cheapestPrice == null) return -1
      return a.cheapestPrice - b.cheapestPrice
    })
}

/** Loads every offer sharing an EAN or MS registry with the given ones. */
async function expandRelated(offers: SearchResult[]): Promise<SearchResult[]> {
  const db = await getDb()
  const merged = new Map<string, SearchResult>()
  for (const offer of offers) merged.set(`${offer.pharmacy}:${offer.skuId}`, offer)

  const seenEans = new Set<string>()
  const seenMs = new Set<string>()
  for (let round = 0; round < 3; round++) {
    const eans = [
      ...new Set(
        [...merged.values()].map((o) => o.normalizedEan).filter(Boolean)
      ),
    ].filter((ean): ean is string => !seenEans.has(ean!))
    const ms = [
      ...new Set([...merged.values()].map((o) => o.msRegistry)),
    ].filter(
      (value): value is string => isRealMsRegistry(value) && !seenMs.has(value)
    )
    if (eans.length === 0 && ms.length === 0) break
    eans.forEach((ean) => seenEans.add(ean))
    ms.forEach((value) => seenMs.add(value))

    const clauses: string[] = []
    const params: unknown[] = []
    if (eans.length) {
      params.push(eans)
      clauses.push(`normalized_ean = ANY($${params.length}::text[])`)
    }
    if (ms.length) {
      params.push(ms)
      clauses.push(`ms_registry = ANY($${params.length}::text[])`)
    }
    const result = await db.query(
      `SELECT * FROM offers WHERE ${clauses.join(" OR ")}`,
      params
    )
    for (const row of result.rows.map(rowToOffer)) {
      merged.set(`${row.pharmacy}:${row.skuId}`, row)
    }
  }
  return [...merged.values()]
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

function rowToOffer(row: Record<string, unknown>): SearchResult {
  return {
    id: Number(row.id),
    pharmacy: row.pharmacy as SearchResult["pharmacy"],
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

export async function getProductGroup(key: string): Promise<ComparisonGroup | null> {
  const db = await getDb()
  const result = await db.query(
    `SELECT * FROM offers WHERE normalized_ean = $1 OR (normalized_ean IS NULL AND normalized_name = $1)`,
    [key]
  )
  const rows = result.rows.map(rowToOffer)

  if (rows.length === 0) return null
  return groupOffers(await expandRelated(rows))[0] ?? null
}
