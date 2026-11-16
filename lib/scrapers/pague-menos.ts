import { VTEX_STORES } from "@/lib/scrapers/stores"
import { scrapeVtexStore, type ScrapeOptions } from "@/lib/scrapers/scrape-vtex"

export const pagueMenosStore = VTEX_STORES["pague-menos"]

export function scrapePagueMenos(options: ScrapeOptions = {}) {
  return scrapeVtexStore(pagueMenosStore, options)
}
