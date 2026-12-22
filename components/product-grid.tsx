"use client"

import { CatalogProduct } from "@/components/catalog-product"
import type { ComparisonGroup } from "@/lib/scrapers/types"

/**
 * Product cards as they were read, unlike LiveCatalog, which also asks the
 * stores for fresh prices: for secondary lists such as related products.
 */
export function ProductGrid({ groups }: { groups: ComparisonGroup[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {groups.map((group) => (
        <li key={group.key}>
          <CatalogProduct group={group} layout="grade" />
        </li>
      ))}
    </ul>
  )
}
