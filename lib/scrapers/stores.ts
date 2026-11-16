import type { PharmacySlug } from "@/lib/scrapers/types"
import type { VtexStore } from "@/lib/scrapers/vtex"

export const VTEX_STORES: Record<PharmacySlug, VtexStore> = {
  "pague-menos": {
    slug: "pague-menos",
    name: "Pague Menos",
    baseUrl: "https://www.paguemenos.com.br",
    skipCategorySlugs: ["servicos-de-saude"],
  },
  venancio: {
    slug: "venancio",
    name: "Drogaria Venancio",
    baseUrl: "https://www.drogariavenancio.com.br",
    skipCategorySlugs: ["brinde", "subhome", "servicos"],
  },
  pacheco: {
    slug: "pacheco",
    name: "Drogarias Pacheco",
    baseUrl: "https://www.drogariaspacheco.com.br",
    skipCategorySlugs: [
      "servicos",
      "consulta-online",
      "aplicacao-de-injetaveis",
      "furar-orelha",
      "aferir-pressao",
    ],
  },
  "sao-paulo": {
    slug: "sao-paulo",
    name: "Drogaria São Paulo",
    baseUrl: "https://www.drogariasaopaulo.com.br",
    skipCategorySlugs: [],
  },
  indiana: {
    slug: "indiana",
    name: "Farmácia Indiana",
    baseUrl: "https://www.farmaciaindiana.com.br",
    skipCategorySlugs: [],
  },
  drogasmil: {
    slug: "drogasmil",
    name: "Drogasmil",
    baseUrl: "https://www.drogasmil.com.br",
    // Test/placeholder categories left in the store's tree.
    skipCategorySlugs: ["mens", "mensclothingt-shirts", "19--teste-"],
  },
}

export function resolveStores(value?: string) {
  if (!value || value === "all") return Object.values(VTEX_STORES)
  return value
    .split(",")
    .map((slug) => slug.trim() as PharmacySlug)
    .map((slug) => {
      const store = VTEX_STORES[slug]
      if (!store) throw new Error(`Farmácia desconhecida: ${slug}`)
      return store
    })
}
