import { searchCatalog } from "@/lib/db/catalog"
import { PHARMACY_LABELS } from "@/lib/scrapers/types"

const query = process.argv.slice(2).join(" ").trim()
if (!query) {
  console.error("Uso: tsx scripts/search-catalog.ts novalgina")
  process.exit(1)
}

async function main() {
  const { groups, total } = await searchCatalog(query, {
    sort: "preco",
    pharmacies: [],
    minPrice: null,
    maxPrice: null,
    limit: 48,
  })
  console.log(`${groups.length} de ${total} produtos (primeira página)`)
  for (const group of groups) {
    console.log(`\n${group.name}`)
    console.log(
      `  ${group.brand ?? "sem marca"}${group.activeIngredient ? ` · ${group.activeIngredient}` : ""} · EAN ${group.ean ?? "—"}`
    )
    for (const offer of group.offers) {
      const price = offer.price == null ? "sem preço" : `R$ ${offer.price.toFixed(2)}`
      const best = offer.price === group.cheapestPrice ? " ← melhor" : ""
      console.log(
        `  ${price.padEnd(12)} ${PHARMACY_LABELS[offer.pharmacy]}${best}`
      )
    }
  }
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
