import fs from "node:fs"
import path from "node:path"
import Database from "better-sqlite3"
import { Pool } from "pg"
import { SCHEMA_SQL } from "@/lib/db/schema"

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local")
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

const DATABASE_URL = process.env.DATABASE_URL_UNPOOLED
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL_UNPOOLED não encontrada em .env.local")
}

const SQLITE_PATH = path.join(process.cwd(), "data", "catalog.sqlite")
const BATCH_SIZE = 2000

type SqliteOfferRow = {
  pharmacy: string
  product_id: string
  sku_id: string
  ean: string | null
  normalized_ean: string | null
  name: string
  normalized_name: string | null
  brand: string | null
  active_ingredient: string | null
  ms_registry: string | null
  slug: string | null
  search_text: string | null
  price: number | null
  list_price: number | null
  available: number
  url: string
  image_url: string | null
  image_urls: string | null
  category: string | null
  scraped_at: string
}

type SqlitePriceHistoryRow = {
  pharmacy: string
  sku_id: string
  price: number | null
  list_price: number | null
  scraped_at: string
}

async function copyOffers(sqlite: Database.Database, pool: Pool) {
  const total = (sqlite.prepare("SELECT COUNT(*) as count FROM offers").get() as { count: number })
    .count
  const select = sqlite.prepare("SELECT * FROM offers ORDER BY id")
  const iterator = select.iterate() as IterableIterator<SqliteOfferRow>

  const columns = [
    "pharmacy", "product_id", "sku_id", "ean", "normalized_ean", "name",
    "normalized_name", "brand", "active_ingredient", "ms_registry", "slug",
    "search_text", "price", "list_price", "available", "url", "image_url",
    "image_urls", "category", "scraped_at",
  ]

  let batch: SqliteOfferRow[] = []
  let done = 0

  async function flush() {
    if (batch.length === 0) return
    const values: unknown[] = []
    const rows: string[] = []
    batch.forEach((row, i) => {
      const base = i * columns.length
      rows.push(`(${columns.map((_, j) => `$${base + j + 1}`).join(", ")})`)
      values.push(
        row.pharmacy,
        row.product_id,
        row.sku_id,
        row.ean,
        row.normalized_ean,
        row.name,
        row.normalized_name,
        row.brand,
        row.active_ingredient,
        row.ms_registry,
        row.slug,
        row.search_text,
        row.price,
        row.list_price,
        Boolean(row.available),
        row.url,
        row.image_url,
        row.image_urls,
        row.category,
        row.scraped_at
      )
    })

    const sql = `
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
    `
    await pool.query(sql, values)
    done += batch.length
    process.stdout.write(`\roffers: ${done}/${total}`)
    batch = []
  }

  for (const row of iterator) {
    batch.push(row)
    if (batch.length >= BATCH_SIZE) await flush()
  }
  await flush()
  process.stdout.write("\n")
}

async function copyPriceHistory(sqlite: Database.Database, pool: Pool) {
  const total = (
    sqlite.prepare("SELECT COUNT(*) as count FROM price_history").get() as { count: number }
  ).count
  const select = sqlite.prepare("SELECT pharmacy, sku_id, price, list_price, scraped_at FROM price_history ORDER BY id")
  const iterator = select.iterate() as IterableIterator<SqlitePriceHistoryRow>

  let batch: SqlitePriceHistoryRow[] = []
  let done = 0

  async function flush() {
    if (batch.length === 0) return
    const columns = ["pharmacy", "sku_id", "price", "list_price", "scraped_at"]
    const values: unknown[] = []
    const rows: string[] = []
    batch.forEach((row, i) => {
      const base = i * columns.length
      rows.push(`(${columns.map((_, j) => `$${base + j + 1}`).join(", ")})`)
      values.push(row.pharmacy, row.sku_id, row.price, row.list_price, row.scraped_at)
    })
    await pool.query(
      `INSERT INTO price_history (${columns.join(", ")}) VALUES ${rows.join(", ")}`,
      values
    )
    done += batch.length
    process.stdout.write(`\rprice_history: ${done}/${total}`)
    batch = []
  }

  for (const row of iterator) {
    batch.push(row)
    if (batch.length >= BATCH_SIZE) await flush()
  }
  await flush()
  process.stdout.write("\n")
}

async function main() {
  const sqlite = new Database(SQLITE_PATH, { readonly: true })
  const pool = new Pool({ connectionString: DATABASE_URL })

  console.log("Criando schema no Neon...")
  await pool.query(SCHEMA_SQL)

  console.log("Copiando offers...")
  await copyOffers(sqlite, pool)

  console.log("Copiando price_history...")
  await copyPriceHistory(sqlite, pool)

  const { rows } = await pool.query("SELECT COUNT(*) as count FROM offers")
  console.log(`Concluído. offers no Neon: ${rows[0].count}`)

  await pool.end()
  sqlite.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
