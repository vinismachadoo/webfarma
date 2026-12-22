import assert from "node:assert/strict"
import { test } from "node:test"
import type { BrandPage } from "@/lib/db/catalog"
import { brandDescription } from "@/lib/seo"

const brand: BrandPage = {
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

test("brandDescription states the counts, price range and cheapest pharmacy", () => {
  assert.equal(
    text(brandDescription(brand)),
    "Compare preços de 25 produtos Novalgina em 6 farmácias, de R$ 9,90 a R$ 54,50. Pague Menos tem o menor preço em 11 deles."
  )
})

test("brandDescription handles one product, one price and a sweep", () => {
  assert.equal(
    text(brandDescription({ ...brand, products: 1, maxPrice: 9.9 })),
    "Compare o preço de 1 produto Novalgina em 6 farmácias, por R$ 9,90."
  )
  assert.match(
    brandDescription({ ...brand, topPharmacyWins: 25 }),
    /Pague Menos tem o menor preço em todos eles\.$/
  )
})
