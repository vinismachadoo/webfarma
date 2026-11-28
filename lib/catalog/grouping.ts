export type GroupableOffer = {
  pharmacy: string
  normalizedEan: string | null
  normalizedName: string
  msRegistry: string | null
}

/** What identifies a product on its own: the EAN, or the name without one. */
export function baseKey(offer: GroupableOffer) {
  return offer.normalizedEan ?? offer.normalizedName
}

export function isRealMsRegistry(value: string | null): value is string {
  return Boolean(value) && /^\d{9,13}$/.test(value!) && !/^0+$/.test(value!)
}

/**
 * Returns the product key of each offer, in the same order. Offers with the
 * same base key are one product, and so are offers joined by an MS registry.
 * A registry only counts when it is a real number (not "ISENTO"/zeros) and no
 * single pharmacy sells several distinct products under it (registries are
 * sometimes shared by a whole product line).
 *
 * The list must hold every offer sharing a base key or registry with another
 * one in it, otherwise the keys come out wrong.
 */
export function assignProductKeys(offers: GroupableOffer[]): string[] {
  const keysByMs = new Map<string, Map<string, Set<string>>>()
  for (const offer of offers) {
    if (!isRealMsRegistry(offer.msRegistry)) continue
    const byPharmacy = keysByMs.get(offer.msRegistry) ?? new Map()
    const keys = byPharmacy.get(offer.pharmacy) ?? new Set<string>()
    keys.add(baseKey(offer))
    byPharmacy.set(offer.pharmacy, keys)
    keysByMs.set(offer.msRegistry, byPharmacy)
  }
  const usable = new Set(
    [...keysByMs]
      .filter(([, byPharmacy]) =>
        [...byPharmacy.values()].every((keys) => keys.size === 1)
      )
      .map(([registry]) => registry)
  )

  const parent = offers.map((_, index) => index)
  const find = (index: number): number => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]]
      index = parent[index]
    }
    return index
  }

  const firstByToken = new Map<string, number>()
  offers.forEach((offer, index) => {
    const tokens = [`k:${baseKey(offer)}`]
    if (offer.msRegistry && usable.has(offer.msRegistry)) {
      tokens.push(`ms:${offer.msRegistry}`)
    }
    for (const token of tokens) {
      const seen = firstByToken.get(token)
      if (seen === undefined) firstByToken.set(token, index)
      else parent[find(index)] = find(seen)
    }
  })

  // The smallest EAN names the group (or the smallest name, without any EAN),
  // so the key does not depend on the order the offers came in.
  const eans = new Map<number, string>()
  const names = new Map<number, string>()
  const keepSmallest = (map: Map<number, string>, root: number, value: string) => {
    const current = map.get(root)
    if (current === undefined || value < current) map.set(root, value)
  }
  offers.forEach((offer, index) => {
    const root = find(index)
    if (offer.normalizedEan) keepSmallest(eans, root, offer.normalizedEan)
    keepSmallest(names, root, offer.normalizedName)
  })

  return offers.map((_, index) => {
    const root = find(index)
    return eans.get(root) ?? names.get(root)!
  })
}
