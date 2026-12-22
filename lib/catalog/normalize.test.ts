import assert from "node:assert/strict"
import { test } from "node:test"
import { brandSlug, ingredientSlugs } from "@/lib/catalog/normalize"

// Real values from the stores' active ingredient fields.
test("ingredientSlugs merges the forms of a salt", () => {
  const cases: Array<[string, string[]]> = [
    ["Com Dipirona", ["dipirona"]],
    ["DIPIRONA MONOIDRATADA", ["dipirona"]],
    ["Dipirona Sódica", ["dipirona"]],
    ["Losartana Potássica 50,0mg", ["losartana"]],
    ["Pantoprazol sódico sesqui-hidratado", ["pantoprazol"]],
    ["Enalapril maleato", ["enalapril"]],
    ["Hemifumarato de Quetiapina", ["quetiapina"]],
    ["Olmesartana Medoxomila", ["olmesartana"]],
    ["Fosfato Sódico de Prednisolona", ["prednisolona"]],
  ]
  for (const [input, expected] of cases) {
    assert.deepEqual(ingredientSlugs(input), expected, input)
  }
})

test("ingredientSlugs splits combinations", () => {
  assert.deepEqual(
    ingredientSlugs("AMOXICILINA TRIIDRATADA,CLAVULANATO DE POTASSIO"),
    ["amoxicilina", "clavulanato-de-potassio"]
  )
  assert.deepEqual(ingredientSlugs("Cloridrato de Metformina + Linagliptina"), [
    "linagliptina",
    "metformina",
  ])
})

test("ingredientSlugs keeps inorganic salts that are the substance", () => {
  assert.deepEqual(ingredientSlugs("Sulfato ferroso"), ["sulfato-ferroso"])
  assert.deepEqual(ingredientSlugs("Cloreto de sódio"), ["cloreto-de-sodio"])
  assert.deepEqual(ingredientSlugs("Fosfato de cálcio"), ["fosfato-de-calcio"])
  assert.deepEqual(ingredientSlugs("Vitamina B12"), ["vitamina-b12"])
})

test("ingredientSlugs drops placeholders and store copy", () => {
  assert.deepEqual(ingredientSlugs("."), [])
  assert.deepEqual(ingredientSlugs("Não especificado"), [])
  assert.deepEqual(ingredientSlugs(null), [])
  assert.deepEqual(
    ingredientSlugs("pregabalina,medicamento para dor neuropática"),
    ["pregabalina"]
  )
})

test("brandSlug groups spellings and drops placeholders", () => {
  assert.equal(brandSlug("TRESemmé"), "tresemme")
  assert.equal(brandSlug("Tresemme"), "tresemme")
  assert.equal(brandSlug("J & I Health"), "j-e-i-health")
  assert.equal(brandSlug("Diversos"), null)
  assert.equal(brandSlug("Outros Produtos"), null)
  assert.equal(brandSlug("NAO DEFINIDO"), null)
  assert.equal(brandSlug("H"), null)
  assert.equal(brandSlug(null), null)
})
