import type { CatalogRefine, SortOrder } from "@/lib/catalog/refine"

// Names compare like they read in Portuguese, ignoring case and accents first.
const NAME = `name COLLATE "pt-BR-x-icu"`

const ORDER_BY: Record<SortOrder, string> = {
  preco: `cheapest ASC NULLS LAST, ${NAME}`,
  "preco-desc": `cheapest DESC NULLS LAST, ${NAME}`,
  nome: NAME,
  "nome-desc": `${NAME} DESC`,
  redes: `pharmacies DESC, cheapest ASC NULLS LAST, ${NAME}`,
  "redes-asc": `pharmacies ASC, cheapest ASC NULLS LAST, ${NAME}`,
}

export const TEXT_MATCH = `search_vector @@ to_tsquery('portuguese', $1)`

export const PARTIAL_MATCH = `(
  name ILIKE $1 OR brand ILIKE $1 OR active_ingredient ILIKE $1
  OR ean ILIKE $1 OR search_text ILIKE $1 OR slug ILIKE $1 OR category ILIKE $1
)`

/**
 * One statement that does the whole search over every match: find the matching
 * products, bring all of their offers, group, filter, sort and only then cut
 * the page. It returns the page and the numbers the filters need.
 *
 * Params: $1 search term, $2 pharmacies (empty = all), $3 min price,
 * $4 max price, $5 page number, $6 page size.
 */
export function searchSql(match: string, sort: SortOrder) {
  // `id` breaks ties, so a product never repeats or vanishes between pages.
  const order = `in_stock DESC, ${ORDER_BY[sort]}, product_key`

  return `
    WITH matched AS (
      SELECT DISTINCT product_key FROM offers
      WHERE product_key IS NOT NULL AND ${match}
    ),
    members AS MATERIALIZED (
      SELECT o.id, o.product_key, o.pharmacy, o.name, o.price, o.available,
        (cardinality($2::text[]) = 0 OR o.pharmacy = ANY($2::text[])) AS selected
      FROM offers o
      JOIN matched USING (product_key)
    ),
    grouped AS (
      SELECT
        product_key,
        coalesce(
          min(price) FILTER (WHERE available), min(price)
        ) AS cheapest_any,
        coalesce(
          min(price) FILTER (WHERE selected AND available),
          min(price) FILTER (WHERE selected)
        ) AS cheapest,
        bool_or(selected) AS listed,
        coalesce(
          bool_or(selected AND available AND price IS NOT NULL), false
        ) AS in_stock,
        count(DISTINCT pharmacy) FILTER (WHERE selected) AS pharmacies,
        (array_agg(name ORDER BY available DESC, price ASC NULLS LAST, id)
          FILTER (WHERE selected))[1] AS name
      FROM members
      GROUP BY product_key
    ),
    filtered AS MATERIALIZED (
      SELECT * FROM grouped
      WHERE listed
        AND ($3::float8 IS NULL OR cheapest >= $3::float8)
        AND ($4::float8 IS NULL OR cheapest <= $4::float8)
    ),
    paging AS (
      SELECT greatest(1, least(
        $5::int, ceil(count(*)::numeric / $6::int)::int
      )) AS page
      FROM filtered
    ),
    page_rows AS (
      SELECT product_key, name, row_number() OVER (ORDER BY ${order}) AS position
      FROM filtered
      ORDER BY position
      LIMIT $6::int
      OFFSET (SELECT (page - 1) * $6::int FROM paging)
    )
    SELECT
      (SELECT count(*)::int FROM grouped) AS matches,
      (SELECT count(*)::int FROM filtered) AS total,
      (SELECT page FROM paging) AS page,
      (SELECT min(cheapest_any) FROM grouped) AS min_price,
      (SELECT max(cheapest_any) FROM grouped) AS max_price,
      -- Feeds the histogram, which ignores the price filter.
      (SELECT coalesce(array_agg(cheapest) FILTER (WHERE cheapest IS NOT NULL), '{}')
        FROM grouped WHERE listed) AS prices,
      (SELECT coalesce(
          json_agg(json_build_object('key', product_key, 'name', name)
            ORDER BY position), '[]')
        FROM page_rows) AS rows
  `
}

export type SearchParams = Pick<
  CatalogRefine,
  "sort" | "pharmacies" | "minPrice" | "maxPrice" | "limit"
>
