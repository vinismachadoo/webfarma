import { Client } from "pg"
import "@/lib/db/catalog" // loads DATABASE_URL from .env.local
import { regroupAll } from "@/lib/db/product-keys"
import { SCHEMA_SQL } from "@/lib/db/schema"

/** Creates the product_key column and fills it for the whole catalog. */
async function main() {
  // VACUUM and the session lock need a direct connection, not the pooler.
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL não definida (verifique .env.local)")
  console.log(`banco: ${new URL(url).hostname}`)

  const db = new Client({ connectionString: url })
  await db.connect()
  try {
    await db.query(SCHEMA_SQL)
    // Keeps scrapes from regrouping while this runs.
    await db.query("SELECT pg_advisory_lock(hashtext('product_key'))")
    await db.query("VACUUM offers")
    const updated = await regroupAll(db, (done, total) => {
      if (done % 50_000 === 0 || done === total) {
        console.log(`${done}/${total}`)
      }
    })
    await db.query("VACUUM (ANALYZE) offers")
    console.log(`product_key atualizado em ${updated} ofertas`)
  } finally {
    await db.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
