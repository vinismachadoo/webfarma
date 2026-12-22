import type { MetadataRoute } from "next"
import { PRODUCT_SITEMAP_SHARDS, absoluteUrl } from "@/lib/site"

// Every crawler is welcome, AI search ones included (OAI-SearchBot, Claude-
// SearchBot, PerplexityBot…): blocking them would keep the site out of the
// answers they cite. To opt out of AI training only, add a rule disallowing
// GPTBot, ClaudeBot, Google-Extended, Applebot-Extended and CCBot.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: [
      absoluteUrl("/sitemap.xml"),
      absoluteUrl("/marca/sitemap.xml"),
      absoluteUrl("/principio-ativo/sitemap.xml"),
      ...Array.from({ length: PRODUCT_SITEMAP_SHARDS }, (_, id) =>
        absoluteUrl(`/produto/sitemap/${id}.xml`)
      ),
    ],
  }
}
