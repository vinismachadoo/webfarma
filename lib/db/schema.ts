import { INDEXABLE_PRODUCT_SQL } from "@/lib/catalog/indexing"

/**
 * A materialized view with one row per key (a brand, an ingredient) with an
 * indexable product: what its page, index and sitemap need. A product counts
 * for every key its offers give it: "Luftal" and "Reckitt Benckiser", or
 * paracetamol and cafeína. Refreshed after each scrape (refreshCatalogViews).
 *
 * @param keys SELECT key, product_key over `offers o`
 * @param names SELECT key, name: the spelling shown for each key
 */
function catalogPagesView(view: string, keys: string, names: string) {
  return `
CREATE MATERIALIZED VIEW IF NOT EXISTS ${view} AS
WITH products AS (
  SELECT
    product_key,
    -- The price the product page shows (cheapestAvailablePrice).
    COALESCE(MIN(price) FILTER (WHERE available), MIN(price)) AS low_price,
    bool_or(available AND price IS NOT NULL) AS in_stock,
    MAX(scraped_at) AS updated_at
  FROM offers
  GROUP BY product_key
  HAVING ${INDEXABLE_PRODUCT_SQL}
),
keyed AS (
  SELECT DISTINCT k.key, k.product_key
  FROM (${keys}) k
  JOIN products p USING (product_key)
  WHERE k.key IS NOT NULL
),
-- Pharmacies selling each product at the price the page shows, ties included.
cheapest AS (
  SELECT DISTINCT o.product_key, o.pharmacy
  FROM offers o
  JOIN products p USING (product_key)
  WHERE o.price = p.low_price AND (o.available OR NOT p.in_stock)
),
top_pharmacy AS (
  SELECT DISTINCT ON (k.key) k.key, c.pharmacy, COUNT(*) AS wins
  FROM keyed k
  JOIN cheapest c USING (product_key)
  GROUP BY k.key, c.pharmacy
  ORDER BY k.key, COUNT(*) DESC, c.pharmacy
),
names AS (${names}),
pharmacies AS (
  SELECT k.key, COUNT(DISTINCT o.pharmacy) AS pharmacies
  FROM keyed k
  JOIN offers o USING (product_key)
  GROUP BY k.key
)
SELECT
  k.key AS slug,
  n.name,
  COUNT(*)::int AS products,
  ph.pharmacies::int AS pharmacies,
  MIN(p.low_price) AS min_price,
  MAX(p.low_price) AS max_price,
  MAX(p.updated_at) AS updated_at,
  t.pharmacy AS top_pharmacy,
  t.wins::int AS top_pharmacy_wins
FROM keyed k
JOIN products p USING (product_key)
JOIN names n USING (key)
JOIN pharmacies ph USING (key)
LEFT JOIN top_pharmacy t USING (key)
GROUP BY k.key, n.name, ph.pharmacies, t.pharmacy, t.wins;

-- Lets REFRESH ... CONCURRENTLY keep serving the old rows while it runs.
CREATE UNIQUE INDEX IF NOT EXISTS idx_${view}_slug ON ${view} (slug);
`
}

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS offers (
  id BIGSERIAL PRIMARY KEY,
  pharmacy TEXT NOT NULL,
  product_id TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  ean TEXT,
  normalized_ean TEXT,
  name TEXT NOT NULL,
  normalized_name TEXT,
  brand TEXT,
  active_ingredient TEXT,
  ms_registry TEXT,
  slug TEXT,
  search_text TEXT,
  price DOUBLE PRECISION,
  list_price DOUBLE PRECISION,
  available BOOLEAN NOT NULL,
  url TEXT NOT NULL,
  image_url TEXT,
  image_urls JSONB,
  category TEXT,
  scraped_at TIMESTAMPTZ NOT NULL,
  UNIQUE (pharmacy, sku_id)
);

-- Postgres keeps the old copy of an updated row until VACUUM frees it, and each
-- daily scrape updates every offer. The default (20% of the table) lets ~100 MB
-- of copies pile up in a database close to its 1 GB limit: clean up at 3%.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE oid = 'offers'::regclass
      AND 'autovacuum_vacuum_scale_factor=0.03' = ANY(reloptions)
  ) THEN
    ALTER TABLE offers SET (autovacuum_vacuum_scale_factor = 0.03);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'offers' AND column_name = 'search_vector'
  ) THEN
    ALTER TABLE offers ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
      to_tsvector('portuguese',
        coalesce(name, '') || ' ' ||
        coalesce(brand, '') || ' ' ||
        coalesce(active_ingredient, '') || ' ' ||
        coalesce(ean, '') || ' ' ||
        coalesce(ms_registry, '') || ' ' ||
        coalesce(category, '') || ' ' ||
        coalesce(slug, '') || ' ' ||
        coalesce(search_text, '')
      )
    ) STORED;
  END IF;
END $$;

-- Which product an offer belongs to (see lib/catalog/grouping.ts). On a database
-- that already has offers, run "npm run db:migrate" to fill it.
ALTER TABLE offers ADD COLUMN IF NOT EXISTS product_key TEXT;

CREATE INDEX IF NOT EXISTS idx_offers_product_key ON offers (product_key);
CREATE INDEX IF NOT EXISTS idx_offers_name_without_ean ON offers (normalized_name) WHERE normalized_ean IS NULL;
CREATE INDEX IF NOT EXISTS idx_offers_search_vector ON offers USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_offers_ean ON offers (ean);
CREATE INDEX IF NOT EXISTS idx_offers_normalized_ean ON offers (normalized_ean);
CREATE INDEX IF NOT EXISTS idx_offers_ms_registry ON offers (ms_registry);
CREATE INDEX IF NOT EXISTS idx_offers_pharmacy ON offers (pharmacy);

-- Keys of the brand and the active ingredients each store gives an offer
-- (brandSlug and ingredientSlugs in lib/catalog/normalize.ts), written with the
-- offer. On a database that already has offers, run "npm run db:migrate-slugs"
-- to fill them, and again after changing those functions.
ALTER TABLE offers ADD COLUMN IF NOT EXISTS brand_slug TEXT;
ALTER TABLE offers ADD COLUMN IF NOT EXISTS ingredient_slugs TEXT[];

CREATE INDEX IF NOT EXISTS idx_offers_brand_slug ON offers (brand_slug);
CREATE INDEX IF NOT EXISTS idx_offers_ingredient_slugs ON offers USING GIN (ingredient_slugs);

-- Display names of the ingredients ("ácido acetilsalicílico"), which only
-- parseIngredients can derive from the raw fields: rewritten by
-- refreshIngredientNames before the views are refreshed.
CREATE TABLE IF NOT EXISTS ingredient_names (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

-- Offers of each store, for the landing page: counting ~300k rows on every visit
-- is wasteful, and the numbers only change when a scrape adds offers. Refreshed
-- with the views below (refreshCatalogViews).
CREATE MATERIALIZED VIEW IF NOT EXISTS pharmacy_counts AS
SELECT pharmacy, COUNT(*)::int AS offers FROM offers GROUP BY pharmacy;

CREATE UNIQUE INDEX IF NOT EXISTS idx_pharmacy_counts_pharmacy ON pharmacy_counts (pharmacy);

-- CREATE ... IF NOT EXISTS keeps an old definition: "npm run db:migrate-slugs"
-- drops and recreates the views.
${catalogPagesView(
  "brand_pages",
  "SELECT brand_slug AS key, product_key FROM offers o",
  // The most common spelling, preferring mixed case to capitals.
  `SELECT DISTINCT ON (brand_slug) brand_slug AS key, brand AS name
   FROM offers
   WHERE brand_slug IS NOT NULL
   GROUP BY brand_slug, brand
   ORDER BY brand_slug, (brand <> upper(brand)) DESC, COUNT(*) DESC, brand`
)}
${catalogPagesView(
  "ingredient_pages",
  "SELECT unnest(ingredient_slugs) AS key, product_key FROM offers o",
  "SELECT slug AS key, name FROM ingredient_names"
)}
`
