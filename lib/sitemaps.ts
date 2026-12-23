import type { MetadataRoute } from "next"
import { catalogPageHref } from "@/lib/catalog/format"
import { MIN_PRODUCTS_PER_CATALOG_PAGE } from "@/lib/catalog/indexing"
import { listCatalogPages, type CatalogPageKind } from "@/lib/db/catalog"
import { absoluteUrl } from "@/lib/site"

/** The brand or ingredient pages worth indexing; only the first page of each. */
export async function catalogPagesSitemap(
  kind: CatalogPageKind
): Promise<MetadataRoute.Sitemap> {
  const pages = await listCatalogPages(kind, {
    minProducts: MIN_PRODUCTS_PER_CATALOG_PAGE,
    order: "products",
  })
  return pages.map((page) => ({
    url: absoluteUrl(catalogPageHref(kind, page.slug)),
    lastModified: page.updatedAt,
  }))
}
