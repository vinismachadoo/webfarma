import type { PharmacySlug } from "@/lib/scrapers/types"

export const PHARMACIES: Record<
  PharmacySlug,
  {
    slug: PharmacySlug
    name: string
    shortName: string
    logo: string
    logoWidth: number
    logoHeight: number
    href: string
  }
> = {
  "pague-menos": {
    slug: "pague-menos",
    name: "Pague Menos",
    shortName: "Pague Menos",
    logo: "/pharmacies/pague-menos.svg",
    logoWidth: 154,
    logoHeight: 50,
    href: "https://www.paguemenos.com.br/",
  },
  venancio: {
    slug: "venancio",
    name: "Drogaria Venancio",
    shortName: "Venancio",
    logo: "/pharmacies/venancio.png",
    logoWidth: 322,
    logoHeight: 291,
    href: "https://www.drogariavenancio.com.br/",
  },
  pacheco: {
    slug: "pacheco",
    name: "Drogarias Pacheco",
    shortName: "Pacheco",
    logo: "/pharmacies/pacheco.svg",
    logoWidth: 40,
    logoHeight: 40,
    href: "https://www.drogariaspacheco.com.br/",
  },
  "sao-paulo": {
    slug: "sao-paulo",
    name: "Drogaria São Paulo",
    shortName: "São Paulo",
    logo: "/pharmacies/sao-paulo.png",
    logoWidth: 180,
    logoHeight: 180,
    href: "https://www.drogariasaopaulo.com.br/",
  },
  indiana: {
    slug: "indiana",
    name: "Farmácia Indiana",
    shortName: "Indiana",
    logo: "/pharmacies/indiana.png",
    logoWidth: 48,
    logoHeight: 48,
    href: "https://www.farmaciaindiana.com.br/",
  },
  drogasmil: {
    slug: "drogasmil",
    name: "Drogasmil",
    shortName: "Drogasmil",
    logo: "/pharmacies/drogasmil.png",
    logoWidth: 180,
    logoHeight: 180,
    href: "https://www.drogasmil.com.br/",
  },
}

export const PHARMACY_LIST = Object.values(PHARMACIES)
