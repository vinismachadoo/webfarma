import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/site"

// Brand, ingredient and product pages have sitemaps of their own, next to
// their routes: app/marca, app/principio-ativo and app/produto.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/marcas"), changeFrequency: "daily", priority: 0.8 },
    {
      url: absoluteUrl("/principios-ativos"),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: absoluteUrl("/guia-de-instalacao"),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ]
}
