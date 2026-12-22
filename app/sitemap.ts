import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/site"

// The brand pages are listed in app/marca/sitemap.ts, and the product pages
// in app/produto/sitemap.ts, split in shards.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/marcas"), changeFrequency: "daily", priority: 0.8 },
    {
      url: absoluteUrl("/guia-de-instalacao"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ]
}
