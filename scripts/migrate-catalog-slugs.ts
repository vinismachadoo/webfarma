import { Client } from "pg"
// Also loads DATABASE_URL from .env.local.
import { refreshIngredientNames } from "@/lib/db/catalog"
import { brandSlug, ingredientSlugs } from "@/lib/catalog/normalize"
import { SCHEMA_SQL } from "@/lib/db/schema"

// Offers updated between two VACUUMs. An UPDATE writes a new copy of each row
// and the old one stays until VACUUM frees it: updating all ~300k offers at
// once would take the database (640 MB in December 2026) past Neon's 1 GB
// project limit. In batches, each one reuses the space the previous freed.
const BATCH = 20_000

/**
 * Fills brand_slug and ingredient_slugs for the whole catalog and the
 * ingredient names, then recreates the brand and ingredient views. Run once on
 * a database that already has offers, and again after changing brandSlug,
 * parseIngredients or the views' definition.
 */
async function main() {
  // VACUUM needs a direct connection, not the pooler.
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL não definida (verifique .env.local)")
  console.log(`banco: ${new URL(url).hostname}`)

  const db = new Client({ connectionString: url })
  await db.connect()
  const size = async () => {
    const result = await db.query(
      `SELECT pg_size_pretty(pg_database_size(current_database())) AS size`
    )
    return String(result.rows[0].size)
  }

  try {
    console.log(`tamanho antes: ${await size()}`)
    await db.query(`
      ALTER TABLE offers ADD COLUMN IF NOT EXISTS brand_slug TEXT;
      ALTER TABLE offers ADD COLUMN IF NOT EXISTS ingredient_slugs TEXT[];
    `)

    // Computed once per distinct value: ~10k brands and ~9k ingredient fields
    // instead of 300k offers.
    const brands = await db.query(
      `SELECT DISTINCT brand FROM offers WHERE brand IS NOT NULL`
    )
    const brandValues = brands.rows.map((row) => String(row.brand))
    await db.query(`
      CREATE TEMP TABLE brand_map (brand TEXT PRIMARY KEY, slug TEXT);
      CREATE TEMP TABLE ingredient_map (raw TEXT PRIMARY KEY, slugs TEXT[]);
    `)
    await db.query(
      `INSERT INTO brand_map SELECT * FROM unnest($1::text[], $2::text[])`,
      [brandValues, brandValues.map((brand) => brandSlug(brand))]
    )

    const ingredients = await db.query(
      `SELECT DISTINCT active_ingredient FROM offers
       WHERE active_ingredient IS NOT NULL`
    )
    const ingredientRows = ingredients.rows.map((row) => {
      const slugs = ingredientSlugs(String(row.active_ingredient))
      return {
        raw: String(row.active_ingredient),
        slugs: slugs.length ? slugs : null,
      }
    })
    await db.query(
      `INSERT INTO ingredient_map
       SELECT * FROM jsonb_to_recordset($1::jsonb) AS v(raw TEXT, slugs TEXT[])`,
      [JSON.stringify(ingredientRows)]
    )

    const range = await db.query(
      `SELECT MIN(id) AS min, MAX(id) AS max FROM offers`
    )
    const min = Number(range.rows[0].min)
    const max = Number(range.rows[0].max)
    let updated = 0
    for (let start = min; start <= max; start += BATCH) {
      // Both columns in one UPDATE, so each row is rewritten once.
      const result = await db.query(
        `UPDATE offers o
         SET brand_slug = b.slug, ingredient_slugs = i.slugs
         FROM offers x
         LEFT JOIN brand_map b ON b.brand = x.brand
         LEFT JOIN ingredient_map i ON i.raw = x.active_ingredient
         WHERE o.id = x.id
           AND o.id >= $1 AND o.id < $2
           AND (o.brand_slug IS DISTINCT FROM b.slug
             OR o.ingredient_slugs IS DISTINCT FROM i.slugs)`,
        [start, start + BATCH]
      )
      updated += result.rowCount ?? 0
      await db.query("VACUUM offers")
      console.log(`id < ${start + BATCH}: ${updated} ofertas · ${await size()}`)
    }

    // Recreated rather than refreshed, so a changed definition takes effect.
    // The names come first: ingredient_pages reads them when created.
    await db.query(`
      DROP MATERIALIZED VIEW IF EXISTS brand_pages;
      DROP MATERIALIZED VIEW IF EXISTS ingredient_pages;
      CREATE TABLE IF NOT EXISTS ingredient_names (
        slug TEXT PRIMARY KEY,
        name TEXT NOT NULL
      );
    `)
    await refreshIngredientNames(db)
    await db.query(SCHEMA_SQL)
    await db.query("VACUUM (ANALYZE) offers")
    const pages = await db.query(
      `SELECT (SELECT COUNT(*) FROM brand_pages) AS brands,
         (SELECT COUNT(*) FROM ingredient_pages) AS ingredients`
    )
    console.log(
      `${pages.rows[0].brands} marcas, ${pages.rows[0].ingredients} princípios ativos · tamanho depois: ${await size()}`
    )
  } finally {
    await db.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
