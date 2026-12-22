import type { MetadataRoute } from "next"
import { brandHref } from "@/lib/catalog/format"
import { MIN_PRODUCTS_PER_BRAND_PAGE } from "@/lib/catalog/indexing"
import { listBrandPages } from "@/lib/db/catalog"
import { absoluteUrl } from "@/lib/site"

// Queried when a crawler asks, never at build time: preview builds have no
// DATABASE_URL, and the brands change with every scrape.
export const dynamic = "force-dynamic"

// Only the first page of each brand: the others are reached by its links.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const brands = await listBrandPages({
    minProducts: MIN_PRODUCTS_PER_BRAND_PAGE,
    order: "products",
  })
  return brands.map((brand) => ({
    url: absoluteUrl(brandHref(brand.slug)),
    lastModified: brand.updatedAt,
  }))
}
