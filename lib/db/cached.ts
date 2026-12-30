/**
 * The reads of the product, brand, ingredient and index pages, kept in the Next
 * data cache: Neon bills the bytes that leave the database, and crawlers ask
 * for the same rows again and again. For the pages only: the scripts, which run
 * outside Next, read lib/db/catalog directly.
 */
import { unstable_cache } from "next/cache"
import * as catalog from "@/lib/db/catalog"

// The scrapes run outside Vercel and can't invalidate the cache, so entries
// expire on their own: this is how far behind a scrape a page can stay. An
// expired entry is still served once, while it is read again.
const REVALIDATE_SECONDS = 6 * 60 * 60

function cached<Args extends unknown[], Result>(
  name: string,
  read: (...args: Args) => Promise<Result>
) {
  return unstable_cache(read, ["catalog", name], {
    revalidate: REVALIDATE_SECONDS,
  })
}

export const getProductGroup = cached("product", catalog.getProductGroup)

export const getCatalogPage = cached("page", catalog.getCatalogPage)

export const findCatalogPages = cached("pages", catalog.findCatalogPages)

export const listCatalogPageProducts = cached(
  "page-products",
  catalog.listCatalogPageProducts
)

export const listSameIngredientProducts = cached(
  "same-ingredient",
  catalog.listSameIngredientProducts
)

/**
 * listCatalogPages with only what a list of links shows: the whole rows of
 * every brand could pass the 2 MB a cache entry holds.
 */
export const listCatalogLinks = cached(
  "links",
  async (...args: Parameters<typeof catalog.listCatalogPages>) =>
    (await catalog.listCatalogPages(...args)).map(
      ({ slug, name, products }) => ({ slug, name, products })
    )
)
