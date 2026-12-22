import type { MetadataRoute } from "next"
import { productHref } from "@/lib/catalog/format"
import { listProductKeys } from "@/lib/db/catalog"
import { MIN_PHARMACIES_TO_INDEX } from "@/lib/seo"
import { PRODUCT_SITEMAP_SHARDS, absoluteUrl } from "@/lib/site"

// Queried when a crawler asks, never at build time: preview builds have no
// DATABASE_URL, and the catalog changes with every scrape.
export const dynamic = "force-dynamic"

export async function generateSitemaps() {
  return Array.from({ length: PRODUCT_SITEMAP_SHARDS }, (_, id) => ({ id }))
}

export default async function sitemap(props: {
  id: Promise<string>
}): Promise<MetadataRoute.Sitemap> {
  const shard = Number(await props.id)
  const products = await listProductKeys(
    shard,
    PRODUCT_SITEMAP_SHARDS,
    MIN_PHARMACIES_TO_INDEX
  )
  return products.map((product) => ({
    url: absoluteUrl(productHref(product.key)),
    lastModified: product.updatedAt,
  }))
}
