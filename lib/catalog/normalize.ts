export function stripAccents(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "")
}

export function normalizeName(value: string) {
  return stripAccents(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function normalizeEan(ean: string | null | undefined) {
  const digits = (ean ?? "").replace(/\D/g, "")
  if (digits.length < 8 || digits.length > 14) return null
  if (/^(\d)\1+$/.test(digits)) return null
  if (digits.startsWith("123456789")) return null
  return digits.padStart(14, "0")
}

export function buildSearchText(parts: Array<string | null | undefined>) {
  return normalizeName(parts.filter(Boolean).join(" "))
}
