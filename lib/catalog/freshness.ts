export const FRESHNESS_HOURS = 6

/** An offer older than this is refreshed live on the next search. */
export function isStale(scrapedAt: string, hours = FRESHNESS_HOURS) {
  const age = Date.now() - new Date(scrapedAt).getTime()
  return age > hours * 60 * 60 * 1000
}
