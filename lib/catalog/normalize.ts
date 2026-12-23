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
  "dia",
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
  "(?:di|hemi)?(?:cloridrato|clorid|bromidrato|besilato|maleato|oxalato|citrato|succinato|tartarato|fumarato|mesilato|hiclato|mucato|valerato|propionato|dipropionato|furoato|acetonido|estolato|benzoato|cipionato|decanoato|enantato|undecilato)"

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

// Abbreviations one store writes: "Ác Fólico", "Vit C", "Acet De Tocoferol".
const ABBREVIATIONS: Array<[RegExp, string]> = [
  [/^ac /, "acido "],
  [/^vit /, "vitamina "],
  [/^acet de /, "acetato de "],
]

// A dose and whatever follows it: "losartana potassica 50,0mg", or a dose
// alone, as in "dipirona 500mg/1,0ml" split at the slash.
const DOSE = /(?:^|\s+)\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|ml|ui|meq|%).*$/

/** Matches the words of a cleaned molecule, whatever lies between them. */
function wordsPattern(molecule: string) {
  return new RegExp(
    `(?<![a-z0-9])${molecule
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .join("[^a-z0-9]+")}(?![a-z0-9])`
  )
}

/**
 * The molecules in a store's active ingredient field, merging the forms of a
 * salt into one: "Com Dipirona", "DIPIRONA MONOIDRATADA" and "Dipirona Sódica"
 * all give dipirona. Combinations give one molecule each:
 * "AMOXICILINA TRIIDRATADA,CLAVULANATO DE POTASSIO" gives amoxicilina and
 * clavulanato de potássio.
 *
 * `name` keeps the accents the store wrote, in lower case as in the official
 * name lists (DCB), except for vitamin letters: "vitamina B12".
 */
export function parseIngredients(value: string | null | undefined) {
  const lower = (value ?? "").normalize("NFC").toLowerCase()
  // Parentheses hold synonyms and notes: "colecalciferol (vitamina D3)",
  // "paracetamol (analgésico/antitérmico)". Blanked out, not removed, so that
  // positions still match `lower`.
  const plain = stripAccents(lower).replace(/\([^()]*\)?/g, (note) =>
    " ".repeat(note.length)
  )
  // Accents map one to one onto letters, so positions in `plain` are
  // positions in `lower` too; a rare character that breaks that loses them.
  const sameLength = plain.length === lower.length
  const found = new Map<string, string>()

  // A comma before a digit is a decimal ("50,0mg"), not a separator.
  for (const raw of plain.split(/\s*(?:\+|,(?!\d)|;|\/|\s+e\s+)\s*/)) {
    const cleaned = raw
      .replace(DOSE, "")
      .replace(/[^a-z0-9 -]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^com\s+/, "")
    const molecule = ABBREVIATIONS.reduce(
      (text, [abbreviation, word]) => text.replace(abbreviation, word),
      cleaned
    )
      .replace(SALT_PREFIX, "")
      .replace(SALT_SUFFIX, "")
      // The botanist in a plant's name: "Passiflora incarnata L.".
      .replace(/ l$/, "")
      // Inverted by some stores: "Citrico Acido".
      .replace(/^(.+) acido$/, "acido $1")
    const slug = slugify(molecule)
    if (
      slug.length < 3 ||
      NOT_AN_INGREDIENT.has(slug) ||
      NOT_AN_INGREDIENT_START.test(molecule) ||
      found.has(slug)
    ) {
      continue
    }

    const match = sameLength ? wordsPattern(molecule).exec(plain) : null
    const name = (
      match ? lower.slice(match.index, match.index + match[0].length) : molecule
    )
      .replace(/[^\p{L}\p{N}-]+/gu, " ")
      .trim()
      .replace(
        /\b(vitamina [a-z])(?=\d|\b)/g,
        (vitamin) => vitamin.slice(0, -1) + vitamin.slice(-1).toUpperCase()
      )
      .replace(
        /\b([a-z])(\d+)\b/g,
        (_, letter, digits) => letter.toUpperCase() + digits
      )
    found.set(slug, name)
  }
  return [...found]
    .map(([slug, name]) => ({ slug, name }))
    .sort((a, b) => a.slug.localeCompare(b.slug))
}

/** The keys of parseIngredients, sorted: the offer's ingredient_slugs. */
export function ingredientSlugs(value: string | null | undefined) {
  return parseIngredients(value).map((ingredient) => ingredient.slug)
}

export function buildSearchText(parts: Array<string | null | undefined>) {
  return normalizeName(parts.filter(Boolean).join(" "))
}
