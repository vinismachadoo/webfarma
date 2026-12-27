import { resolveStores } from "@/lib/scrapers/stores"
import { scrapeVtexStore } from "@/lib/scrapers/scrape-vtex"
import { refreshCatalogViews } from "@/lib/db/catalog"

function arg(name: string) {
  const index = process.argv.indexOf(name)
  if (index === -1) return undefined
  return process.argv[index + 1]
}

function hasFlag(name: string) {
  return process.argv.includes(name)
}

async function main() {
  const stores = resolveStores(arg("--pharmacy") ?? "all")
  const query = arg("--query")
  const category = arg("--category")
  const maxProducts = arg("--max-products")
  const full = hasFlag("--full")

  for (const store of stores) {
    const result = await scrapeVtexStore(store, {
      query,
      category,
      full,
      maxProducts: maxProducts ? Number(maxProducts) : undefined,
      onProgress({ pharmacy, path, page, total, upserted }) {
        console.log(
          `[${pharmacy}] ${path} página ${page} · ${upserted}/${total} salvos`
        )
      },
    })

    console.log(
      `[${result.pharmacy}] concluído: ${result.upserted} ofertas em ${result.scrapedAt}`
    )
  }

  // Runs of several pharmacies at once refresh the views only after the last.
  if (hasFlag("--skip-views")) process.exit(0)

  // Brand pages count products and prices: bring them up to date.
  await refreshCatalogViews()
  console.log("páginas de marca atualizadas")

  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
