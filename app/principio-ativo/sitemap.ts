import { catalogPagesSitemap } from "@/lib/sitemaps"

// Queried when a crawler asks, never at build time: preview builds have no
// DATABASE_URL, and the pages change with every scrape.
export const dynamic = "force-dynamic"

export default function sitemap() {
  return catalogPagesSitemap("ingredient")
}
