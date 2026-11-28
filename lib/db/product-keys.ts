import type { PoolClient } from "pg"
import {
  assignProductKeys,
  baseKey,
  isRealMsRegistry,
  type GroupableOffer,
} from "@/lib/catalog/grouping"

export type KeyedOffer = GroupableOffer & {
  id: string
  productKey: string | null
}

const COLUMNS =
  "id, pharmacy, normalized_ean, normalized_name, ms_registry, product_key"

function toKeyedOffer(row: Record<string, string | null>): KeyedOffer {
  return {
    id: row.id!,
    pharmacy: row.pharmacy!,
    normalizedEan: row.normalized_ean,
    normalizedName: row.normalized_name ?? "",
    msRegistry: row.ms_registry,
    productKey: row.product_key,
  }
}

type Queryable = Pick<PoolClient, "query">

function changedKeys(offers: KeyedOffer[]) {
  const keys = assignProductKeys(offers)
  return offers.flatMap((offer, index) =>
    offer.productKey === keys[index]
      ? []
      : [{ id: offer.id, key: keys[index] }]
  )
}

async function saveKeys(
  db: Queryable,
  rows: Array<{ id: string; key: string }>
) {
  if (rows.length === 0) return
  await db.query(
    `UPDATE offers SET product_key = next.key
     FROM unnest($1::bigint[], $2::text[]) AS next(id, key)
     WHERE offers.id = next.id`,
    [rows.map((row) => row.id), rows.map((row) => row.key)]
  )
}

/**
 * Regroups the whole catalog. Outside a transaction, each batch commits on its
 * own and the VACUUM between batches lets the next ones reuse the space of the
 * old row versions. Updating every row at once about doubles the table, which
 * does not fit the database size limit. Safe to run again if it stops halfway.
 */
export async function regroupAll(
  db: Queryable,
  onProgress?: (done: number, total: number) => void
) {
  const result = await db.query(`SELECT ${COLUMNS} FROM offers ORDER BY id`)
  const changed = changedKeys(result.rows.map(toKeyedOffer))

  const size = 5000
  for (let start = 0; start < changed.length; start += size) {
    await saveKeys(db, changed.slice(start, start + size))
    await db.query("VACUUM offers")
    onProgress?.(Math.min(start + size, changed.length), changed.length)
  }
  return changed.length
}

export type RegroupSeeds = {
  productKeys: Set<string>
  baseKeys: Set<string>
  registries: Set<string>
}

/**
 * Regroups only what the seeds can affect: follows shared keys and registries
 * until no new offer shows up, so the grouping sees each product as a whole.
 */
export async function regroupAffected(db: PoolClient, seeds: RegroupSeeds) {
  const productKeys = new Set(seeds.productKeys)
  const baseKeys = new Set(seeds.baseKeys)
  const registries = new Set([...seeds.registries].filter(isRealMsRegistry))

  for (;;) {
    const before = productKeys.size + baseKeys.size + registries.size
    // A UNION lets each branch use its own index.
    const result = await db.query(
      `SELECT ${COLUMNS} FROM offers WHERE product_key = ANY($1::text[])
       UNION
       SELECT ${COLUMNS} FROM offers WHERE normalized_ean = ANY($2::text[])
       UNION
       SELECT ${COLUMNS} FROM offers
         WHERE normalized_ean IS NULL AND normalized_name = ANY($2::text[])
       UNION
       SELECT ${COLUMNS} FROM offers WHERE ms_registry = ANY($3::text[])`,
      [[...productKeys], [...baseKeys], [...registries]]
    )
    const offers = result.rows.map(toKeyedOffer)
    for (const offer of offers) {
      if (offer.productKey) productKeys.add(offer.productKey)
      baseKeys.add(baseKey(offer))
      if (isRealMsRegistry(offer.msRegistry)) registries.add(offer.msRegistry)
    }
    if (productKeys.size + baseKeys.size + registries.size === before) {
      return saveKeys(db, changedKeys(offers))
    }
  }
}
