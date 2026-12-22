import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/site"

// The product pages are listed in app/produto/sitemap.ts, split in shards.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    {
      url: absoluteUrl("/guia-de-instalacao"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ]
}
