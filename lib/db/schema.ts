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

CREATE TABLE IF NOT EXISTS price_history (
  id BIGSERIAL PRIMARY KEY,
  pharmacy TEXT NOT NULL,
  sku_id TEXT NOT NULL,
  price DOUBLE PRECISION,
  list_price DOUBLE PRECISION,
  scraped_at TIMESTAMPTZ NOT NULL
);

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
CREATE INDEX IF NOT EXISTS idx_price_history_pharmacy_sku ON price_history (pharmacy, sku_id);
`
