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

/** "Ácido Hialurônico" → "acido-hialuronico". */
export function slugify(value: string) {
  return stripAccents(value)
    .toLowerCase()
    .replace(/&/g, " e ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

// Placeholders some stores put in the brand field.
const NOT_A_BRAND = new Set([
  "diversos",
  "generico",
  "genericos",
  "marca-propria",
  "marcas-de-impacto",
  "nao-definido",
  "nao-informado",
  "outros",
  "outros-produtos",
  "sem-marca",
])

/**
 * Groups the ways stores spell one brand ("TRESEMME", "TRESemmé") under one
 * key, the /marca/[slug] URL. Null for placeholders such as "Diversos".
 */
export function brandSlug(brand: string | null | undefined) {
  const slug = slugify(brand ?? "")
  if (slug.length < 2 || NOT_A_BRAND.has(slug)) return null
  return slug
}

// Placeholders and drug classes some stores put in the active ingredient field.
const NOT_AN_INGREDIENT = new Set([
  "antimicrobiano",
  "nao-especificado",
  "nao-informado",
  "nao-se-aplica",
  "n-a",
])

// Store copy written into the field: "medicamento para dor neuropática".
const NOT_AN_INGREDIENT_START =
  /^(?:medicamento|tratamento|terapia|controle|capsulas?|comprimidos?|indicad[oa]|uso) /

// Organic salts of the molecule. Inorganic ones (sulfato, cloreto,
// carbonato…) are left alone, since in "sulfato ferroso" or "cloreto de sodio"
// they are the substance itself.
const SALT =
  "(?:di|hemi)?(?:cloridrato|bromidrato|besilato|maleato|oxalato|citrato|succinato|tartarato|fumarato|mesilato|hiclato|valerato|propionato|dipropionato|furoato|acetonido|estolato|benzoato|cipionato|decanoato|enantato|undecilato)"

// In front of the molecule: "cloridrato de metformina", "cloridrato
// sertralina", "fosfato sodico de prednisolona".
const SALT_PREFIX = new RegExp(
  `^(?:${SALT}|(?:fosfato|succinato) sodic[oa](?= de ))\\s+(?:de\\s+)?`
)

// After the molecule: "dipirona sodica", "pantoprazol sodico sesqui-hidratado",
// "amoxicilina triidratada", "enalapril maleato", "olmesartana medoxomila".
const SALT_SUFFIX = new RegExp(
  `(?:\\s+(?:${SALT}|sodic[oa]|dissodic[oa]|potassic[oa]|calcic[oa]|magnesic[oa]|monossodic[oa]|(?:mono|di|tri|sesqui|hemi|penta)?-?h?idratad[oa]|anidr[oa]|medoxomila|arginina|erbumina))+$`
)

// A dose and whatever follows it: "losartana potassica 50,0mg".
const DOSE = /\s+\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|ui|meq|%).*$/

/**
 * Keys of the molecules in a store's active ingredient field, merging the
 * forms of a salt into one: "Com Dipirona", "DIPIRONA MONOIDRATADA" and
 * "Dipirona Sódica" all give ["dipirona"]. Combinations give one key per
 * molecule: "AMOXICILINA TRIIDRATADA,CLAVULANATO DE POTASSIO" gives
 * ["amoxicilina", "clavulanato-de-potassio"].
 */
export function ingredientSlugs(value: string | null | undefined) {
  const slugs = new Set<string>()
  const parts = stripAccents(value ?? "")
    .toLowerCase()
    // A comma before a digit is a decimal ("50,0mg"), not a separator.
    .split(/\s*(?:\+|,(?!\d)|;|\/|\s+e\s+)\s*/)
  for (const raw of parts) {
    const molecule = raw
      .replace(DOSE, "")
      .replace(/[^a-z0-9 -]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^com\s+/, "")
      .replace(SALT_PREFIX, "")
      .replace(SALT_SUFFIX, "")
    const slug = slugify(molecule)
    if (
      slug.length < 3 ||
      NOT_AN_INGREDIENT.has(slug) ||
      NOT_AN_INGREDIENT_START.test(molecule)
    ) {
      continue
    }
    slugs.add(slug)
  }
  return [...slugs].sort()
}

export function buildSearchText(parts: Array<string | null | undefined>) {
  return normalizeName(parts.filter(Boolean).join(" "))
}
