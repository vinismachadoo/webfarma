import { refreshCatalogViews } from "@/lib/db/catalog"
import { resolveStores } from "@/lib/scrapers/stores"
import { updateStoreOffers } from "@/lib/scrapers/update-offers"

function arg(name: string) {
  const index = process.argv.indexOf(name)
  if (index === -1) return undefined
  return process.argv[index + 1]
}

async function main() {
  const stores = resolveStores(arg("--pharmacy") ?? "all")
  const maxProducts = arg("--max-products")

  for (const store of stores) {
    const result = await updateStoreOffers(store, {
      maxProducts: maxProducts ? Number(maxProducts) : undefined,
      onProgress(done, total, updated) {
        console.log(
          `[${store.slug}] ${done}/${total} produtos · ${updated} ofertas atualizadas`
        )
      },
    })
    console.log(
      `[${store.slug}] concluído: ${result.updated} atualizadas, ${result.unavailable} fora da loja`
    )
  }

  // Runs of several pharmacies at once refresh the views only after the last.
  if (!process.argv.includes("--skip-views")) await refreshCatalogViews()
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
