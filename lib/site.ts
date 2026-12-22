export const SITE_URL = "https://webfarmaapp.vercel.app"
export const SITE_NAME = "WebFarma"
export const SITE_DESCRIPTION =
  "Compare preços de farmácia e compre pelo menor valor nas redes Pague Menos, Venancio, Pacheco, São Paulo, Indiana e Drogasmil."

// Product sitemaps (app/produto/sitemap.ts). About 135k products in December
// 2026, so 13.5k per shard: a sitemap holds at most 50,000 URLs, which leaves
// room to grow to ~500k products before raising this.
export const PRODUCT_SITEMAP_SHARDS = 10

/** Pages that set their own `openGraph` replace the layout's whole object, so they spread this. */
export const OPEN_GRAPH_DEFAULTS = {
  siteName: SITE_NAME,
  locale: "pt_BR",
  type: "website",
} as const

export function absoluteUrl(path: string) {
  return new URL(path, SITE_URL).toString()
}
