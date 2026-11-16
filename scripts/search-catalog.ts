import { searchCompared } from "@/lib/db/catalog"
import { PHARMACY_LABELS } from "@/lib/scrapers/types"

const query = process.argv.slice(2).join(" ").trim()
if (!query) {
  console.error("Uso: tsx scripts/search-catalog.ts novalgina")
  process.exit(1)
}

for (const group of searchCompared(query)) {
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
