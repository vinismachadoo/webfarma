// Which pages search engines are asked to index. Shared by the pages (robots
// meta), the sitemaps and the brand and ingredient views, so they never
// disagree.

/** Pharmacies selling a product, one with a price, before its page is indexed. */
export const MIN_PHARMACIES_TO_INDEX = 2

/**
 * Indexable products a brand or ingredient needs before its page is indexed
 * and linked.
 */
export const MIN_PRODUCTS_PER_CATALOG_PAGE = 3

/**
 * SQL condition, for a GROUP BY product_key over offers, that matches the
 * products isIndexable (lib/seo.ts) accepts.
 */
export const INDEXABLE_PRODUCT_SQL = `COUNT(DISTINCT pharmacy) >= ${MIN_PHARMACIES_TO_INDEX} AND bool_or(price IS NOT NULL)`
