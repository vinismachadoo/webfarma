"use client"

import { useEffect, useState } from "react"
import { CatalogProduct } from "@/components/catalog-product"
import { isStale } from "@/lib/catalog/freshness"
import { cheapestAvailablePrice } from "@/lib/catalog/price"
import type { ViewMode } from "@/lib/catalog/refine"
import type { CatalogOffer, ComparisonGroup } from "@/lib/scrapers/types"

type RefreshResponse = { offers?: CatalogOffer[] }

function applyOffers(groups: ComparisonGroup[], fresh: CatalogOffer[]) {
  const byKey = new Map(
    fresh.map((offer) => [`${offer.pharmacy}:${offer.skuId}`, offer])
  )

  return groups.map((group) => {
    let changed = false
    const offers = group.offers.map((offer) => {
      const updated = byKey.get(`${offer.pharmacy}:${offer.skuId}`)
      if (!updated) return offer
      changed = true
      return updated
    })
    if (!changed) return group

    return {
      ...group,
      offers: offers.sort((a, b) => {
        if (a.available !== b.available) return a.available ? -1 : 1
        if (a.price == null) return 1
        if (b.price == null) return -1
        return a.price - b.price
      }),
      cheapestPrice: cheapestAvailablePrice(offers),
    }
  })
}

export function LiveCatalog({
  initialGroups,
  view,
  className,
}: {
  initialGroups: ComparisonGroup[]
  view: ViewMode | null
  className?: string
}) {
  const [groups, setGroups] = useState(initialGroups)

  useEffect(() => {
    setGroups(initialGroups)

    const targets = new Map<string, { pharmacy: string; productId: string }>()
    for (const group of initialGroups) {
      for (const offer of group.offers) {
        if (!isStale(offer.scrapedAt)) continue
        targets.set(`${offer.pharmacy}:${offer.productId}`, {
          pharmacy: offer.pharmacy,
          productId: offer.productId,
        })
      }
    }

    let cancelled = false

    for (const target of targets.values()) {
      fetch("/api/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(target),
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: RefreshResponse | null) => {
          if (cancelled || !data?.offers?.length) return
          setGroups((current) => applyOffers(current, data.offers!))
        })
        .catch(() => {})
    }

    return () => {
      cancelled = true
    }
  }, [initialGroups])

  return (
    <ul className={className}>
      {groups.map((group) => (
        <li key={group.key}>
          <CatalogProduct group={group} layout={view} />
        </li>
      ))}
    </ul>
  )
}
