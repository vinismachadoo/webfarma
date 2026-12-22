import assert from "node:assert/strict"
import { test } from "node:test"
import type { CatalogPage } from "@/lib/db/catalog"
import { catalogPageDescription } from "@/lib/seo"

const brand: CatalogPage = {
  slug: "novalgina",
  name: "Novalgina",
  products: 25,
  pharmacies: 6,
  minPrice: 9.9,
  maxPrice: 54.5,
  updatedAt: "2026-12-21T12:00:00.000Z",
  topPharmacy: "pague-menos",
  topPharmacyWins: 11,
}

const text = (value: string) => value.replace(/\s/g, " ")

test("catalogPageDescription states the counts, price range and cheapest pharmacy", () => {
  assert.equal(
    text(catalogPageDescription("brand", brand)),
    "Compare preços de 25 produtos Novalgina em 6 farmácias, de R$ 9,90 a R$ 54,50. Pague Menos tem o menor preço em 11 deles."
  )
})

test("catalogPageDescription handles one product, one price and a sweep", () => {
  assert.equal(
    text(
      catalogPageDescription("brand", { ...brand, products: 1, maxPrice: 9.9 })
    ),
    "Compare o preço de 1 produto Novalgina em 6 farmácias, por R$ 9,90."
  )
  assert.match(
    catalogPageDescription("brand", { ...brand, topPharmacyWins: 25 }),
    /Pague Menos tem o menor preço em todos eles\.$/
  )
})

test("catalogPageDescription words an ingredient as what the products contain", () => {
  assert.match(
    text(catalogPageDescription("ingredient", { ...brand, name: "dipirona" })),
    /^Compare preços de 25 produtos com dipirona em 6 farmácias/
  )
})
