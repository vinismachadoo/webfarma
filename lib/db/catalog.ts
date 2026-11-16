import { cheapestAvailablePrice } from "@/lib/catalog/price"
import fs from "node:fs"
import path from "node:path"
import Database from "better-sqlite3"
import type { CatalogOffer, ComparisonGroup, PharmacySlug } from "@/lib/scrapers/types"

const DATA_DIR = path.join(process.cwd(), "data")
const DB_PATH = path.join(DATA_DIR, "catalog.sqlite")

let db: Database.Database | null = null

export function getCatalogDb() {
  if (db) return db

  fs.mkdirSync(DATA_DIR, { recursive: true })
  db = new Database(DB_PATH)
  db.pragma("journal_mode = WAL")
  migrate(db)
  return db
}

function columnNames(database: Database.Database, table: string) {
  return (
    database.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  ).map((column) => column.name)
}

function migrate(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY,
      pharmacy TEXT NOT NULL,
      product_id TEXT NOT NULL,
      sku_id TEXT NOT NULL,
      ean TEXT,
      name TEXT NOT NULL,
      brand TEXT,
      active_ingredient TEXT,
      ms_registry TEXT,
      price REAL,
      list_price REAL,
      available INTEGER NOT NULL,
      url TEXT NOT NULL,
      image_url TEXT,
      category TEXT,
      scraped_at TEXT NOT NULL,
      UNIQUE(pharmacy, sku_id)
    );

    CREATE TABLE IF NOT EXISTS price_history (
      id INTEGER PRIMARY KEY,
      pharmacy TEXT NOT NULL,
      sku_id TEXT NOT NULL,
      price REAL,
      list_price REAL,
      scraped_at TEXT NOT NULL
    );
  `)

  const columns = new Set(columnNames(database, "offers"))
  const additions: Array<[string, string]> = [
    ["normalized_ean", "TEXT"],
    ["normalized_name", "TEXT"],
    ["slug", "TEXT"],
    ["search_text", "TEXT"],
    ["image_urls", "TEXT"],
  ]

  for (const [name, type] of additions) {
    if (!columns.has(name)) {
      database.exec(`ALTER TABLE offers ADD COLUMN ${name} ${type}`)
    }
  }

  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_offers_ean ON offers(ean);
    CREATE INDEX IF NOT EXISTS idx_offers_normalized_ean ON offers(normalized_ean);
    CREATE INDEX IF NOT EXISTS idx_offers_ms_registry ON offers(ms_registry);
    CREATE INDEX IF NOT EXISTS idx_offers_name ON offers(name);
    CREATE INDEX IF NOT EXISTS idx_offers_pharmacy ON offers(pharmacy);
    CREATE TABLE IF NOT EXISTS schema_meta (key TEXT PRIMARY KEY, value TEXT);
  `)

  const ftsVersion = database
    .prepare(`SELECT value FROM schema_meta WHERE key = 'fts'`)
    .get() as { value: string } | undefined

  if (ftsVersion?.value !== "2") {
    database.exec(`DROP TABLE IF EXISTS offers_fts`)
    database.exec(`
      CREATE VIRTUAL TABLE offers_fts USING fts5(
        name,
        brand,
        active_ingredient,
        ean,
        ms_registry,
        category,
        slug,
        search_text,
        content='offers',
        content_rowid='id'
      );
      INSERT INTO offers_fts (
        rowid, name, brand, active_ingredient, ean, ms_registry, category, slug, search_text
      )
      SELECT id, name, brand, active_ingredient, ean, ms_registry, category, slug, search_text
      FROM offers;
    `)
    database
      .prepare(
        `INSERT INTO schema_meta (key, value) VALUES ('fts', '2')
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`
      )
      .run()
  }
}

export function upsertOffers(offers: CatalogOffer[]) {
  const database = getCatalogDb()
  const select = database.prepare(
    `SELECT id, price, list_price FROM offers WHERE pharmacy = ? AND sku_id = ?`
  )
  const insert = database.prepare(`
    INSERT INTO offers (
      pharmacy, product_id, sku_id, ean, normalized_ean, name, normalized_name,
      brand, active_ingredient, ms_registry, slug, search_text, price, list_price,
      available, url, image_url, image_urls, category, scraped_at
    ) VALUES (
      @pharmacy, @productId, @skuId, @ean, @normalizedEan, @name, @normalizedName,
      @brand, @activeIngredient, @msRegistry, @slug, @searchText, @price, @listPrice,
      @available, @url, @imageUrl, @imageUrls, @category, @scrapedAt
    )
  `)
  const update = database.prepare(`
    UPDATE offers SET
      product_id = @productId,
      ean = @ean,
      normalized_ean = @normalizedEan,
      name = @name,
      normalized_name = @normalizedName,
      brand = @brand,
      active_ingredient = @activeIngredient,
      ms_registry = @msRegistry,
      slug = @slug,
      search_text = @searchText,
      price = @price,
      list_price = @listPrice,
      available = @available,
      url = @url,
      image_url = @imageUrl,
      image_urls = @imageUrls,
      category = @category,
      scraped_at = @scrapedAt
    WHERE pharmacy = @pharmacy AND sku_id = @skuId
  `)
  const history = database.prepare(`
    INSERT INTO price_history (pharmacy, sku_id, price, list_price, scraped_at)
    VALUES (@pharmacy, @skuId, @price, @listPrice, @scrapedAt)
  `)
  const ftsInsert = database.prepare(`
    INSERT INTO offers_fts (
      rowid, name, brand, active_ingredient, ean, ms_registry, category, slug, search_text
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const ftsDelete = database.prepare(`DELETE FROM offers_fts WHERE rowid = ?`)

  const persist = database.transaction((rows: CatalogOffer[]) => {
    for (const offer of rows) {
      const existing = select.get(offer.pharmacy, offer.skuId) as
        | { id: number; price: number | null; list_price: number | null }
        | undefined
      const payload = {
        ...offer,
        available: offer.available ? 1 : 0,
        imageUrls: JSON.stringify(offer.imageUrls ?? []),
      }

      const writeFts = (id: number | bigint) => {
        ftsInsert.run(
          id,
          offer.name,
          offer.brand,
          offer.activeIngredient,
          offer.ean,
          offer.msRegistry,
          offer.category,
          offer.slug,
          offer.searchText
        )
      }

      if (existing) {
        update.run(payload)
        ftsDelete.run(existing.id)
        writeFts(existing.id)
        if (existing.price !== offer.price || existing.list_price !== offer.listPrice) {
          history.run(payload)
        }
      } else {
        const result = insert.run(payload)
        writeFts(result.lastInsertRowid)
        history.run(payload)
      }
    }
  })

  persist(offers)
}

export type SearchResult = CatalogOffer & { id: number }

export function searchOffers(query: string, limit = 80): SearchResult[] {
  const database = getCatalogDb()
  const trimmed = query.trim()
  if (!trimmed) return []

  const ftsQuery = trimmed
    .split(/\s+/)
    .map((term) => `${term.replace(/[^\p{L}\p{N}-]+/gu, "")}*`)
    .filter((term) => term !== "*")
    .join(" AND ")

  try {
    return database
      .prepare(
        `
        SELECT offers.*
        FROM offers
        JOIN offers_fts ON offers.id = offers_fts.rowid
        WHERE offers_fts MATCH ?
        ORDER BY offers.price IS NULL, offers.price ASC
        LIMIT ?
      `
      )
      .all(ftsQuery, limit)
      .map((row) => rowToOffer(row as Record<string, unknown>))
  } catch {
    const like = `%${trimmed}%`
    return database
      .prepare(
        `
        SELECT *
        FROM offers
        WHERE name LIKE ? OR brand LIKE ? OR active_ingredient LIKE ?
          OR ean LIKE ? OR search_text LIKE ? OR slug LIKE ? OR category LIKE ?
        ORDER BY price IS NULL, price ASC
        LIMIT ?
      `
      )
      .all(like, like, like, like, like, like, like, limit)
      .map((row) => rowToOffer(row as Record<string, unknown>))
  }
}

export function searchCompared(query: string, limit = 80): ComparisonGroup[] {
  const matches = searchOffers(query, limit)
  if (matches.length === 0) return []

  return groupOffers(expandRelated(matches))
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
function expandRelated(offers: SearchResult[]): SearchResult[] {
  const database = getCatalogDb()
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
    if (eans.length) clauses.push(`normalized_ean IN (${eans.map(() => "?").join(", ")})`)
    if (ms.length) clauses.push(`ms_registry IN (${ms.map(() => "?").join(", ")})`)
    const rows = database
      .prepare(`SELECT * FROM offers WHERE ${clauses.join(" OR ")}`)
      .all(...eans, ...ms)
      .map((row) => rowToOffer(row as Record<string, unknown>))
    for (const offer of rows) merged.set(`${offer.pharmacy}:${offer.skuId}`, offer)
  }
  return [...merged.values()]
}

export function countOffers() {
  const database = getCatalogDb()
  const row = database.prepare(`SELECT COUNT(*) as count FROM offers`).get() as {
    count: number
  }
  return row.count
}

export function countOffersByPharmacy() {
  const database = getCatalogDb()
  return database
    .prepare(
      `SELECT pharmacy, COUNT(*) as count FROM offers GROUP BY pharmacy ORDER BY pharmacy`
    )
    .all() as Array<{ pharmacy: PharmacySlug; count: number }>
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
    price: (row.price as number | null) ?? null,
    listPrice: (row.list_price as number | null) ?? null,
    available: Boolean(row.available),
    url: String(row.url),
    imageUrl: (row.image_url as string | null) ?? null,
    imageUrls: parseImageUrls(row.image_urls, row.image_url),
    category: (row.category as string | null) ?? null,
    scrapedAt: String(row.scraped_at),
  }
}

export function getProductGroup(key: string): ComparisonGroup | null {
  const database = getCatalogDb()
  const rows = database
    .prepare(
      `SELECT * FROM offers
       WHERE normalized_ean = @key
          OR (normalized_ean IS NULL AND normalized_name = @key)`
    )
    .all({ key })
    .map((row) => rowToOffer(row as Record<string, unknown>))

  if (rows.length === 0) return null
  return groupOffers(expandRelated(rows))[0] ?? null
}
