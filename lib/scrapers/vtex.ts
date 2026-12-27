import { buildSearchText, normalizeEan, normalizeName } from "@/lib/catalog/normalize"
import type { CatalogOffer, PharmacySlug } from "@/lib/scrapers/types"

const PAGE_SIZE = 50
const MAX_PAGES = 50
const DEFAULT_DELAY_MS = 350

const ACTIVE_INGREDIENT_KEYS = [
  "NomeSubstanciaPrincipioAtivo",
  "Principio Ativo",
  "Princípio Ativo",
]

const MS_REGISTRY_KEYS = ["NumeroRegistroMS", "Registro Anvisa"]
const EAN_PROPERTY_KEYS = ["Informacoes Produtos x EAN", "EAN"]

export type VtexStore = {
  slug: PharmacySlug
  name: string
  baseUrl: string
  skipCategorySlugs?: string[]
}

export type VtexCategory = {
  id: number
  name: string
  url: string
  children?: VtexCategory[]
}

type FacetValue = {
  key: string
  value: string
  name: string
  quantity: number
}

type Facet = {
  key: string
  name: string
  values: FacetValue[]
}

type VtexSearchResponse = {
  recordsFiltered: number
  products: VtexProduct[]
}

export type VtexProduct = {
  productId: string
  productName: string
  brand?: string
  linkText: string
  categories?: string[]
  properties?: Array<{ name: string; values: string[] }>
  items?: VtexSku[]
}

type VtexSku = {
  itemId: string
  name?: string
  ean?: string
  images?: Array<{ imageUrl?: string }>
  sellers?: Array<{
    sellerDefault?: boolean
    commertialOffer?: {
      Price?: number
      ListPrice?: number
      IsAvailable?: boolean
      AvailableQuantity?: number
    }
  }>
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function firstProperty(product: VtexProduct, names: string[]) {
  for (const name of names) {
    const value = product.properties?.find((property) => property.name === name)
      ?.values[0]
    if (value) return value
  }
  return null
}

function defaultSeller(sku: VtexSku) {
  return sku.sellers?.find((seller) => seller.sellerDefault) ?? sku.sellers?.[0]
}

export function mapVtexProduct(
  store: VtexStore,
  product: VtexProduct,
  scrapedAt: string
): CatalogOffer[] {
  const offers: CatalogOffer[] = []
  const activeIngredient = firstProperty(product, ACTIVE_INGREDIENT_KEYS)
  const msRegistry = firstProperty(product, MS_REGISTRY_KEYS)
  const propertyEan = firstProperty(product, EAN_PROPERTY_KEYS)
  const category = product.categories?.[0]?.replace(/^\/|\/$/g, "") ?? null

  for (const sku of product.items ?? []) {
    const seller = defaultSeller(sku)
    const offer = seller?.commertialOffer
    const price = offer?.Price ?? null
    const ean = sku.ean || propertyEan || null
    const name = product.productName
    const imageUrls = (sku.images ?? [])
      .map((image) => image.imageUrl)
      .filter((src): src is string => Boolean(src))

    offers.push({
      pharmacy: store.slug,
      productId: product.productId,
      skuId: sku.itemId,
      ean,
      normalizedEan: normalizeEan(ean),
      name,
      normalizedName: normalizeName(name),
      brand: product.brand ?? null,
      activeIngredient,
      msRegistry,
      slug: product.linkText,
      searchText: buildSearchText([
        name,
        sku.name,
        product.brand,
        ean,
        activeIngredient,
        msRegistry,
        category,
        product.linkText,
      ]),
      price: price === 0 ? null : price,
      listPrice: offer?.ListPrice ?? null,
      available: Boolean(
        offer?.IsAvailable ?? (offer?.AvailableQuantity ?? 0) > 0
      ),
      url: `${store.baseUrl}/${product.linkText}/p`,
      imageUrl: imageUrls[0] ?? null,
      imageUrls,
      category,
      scrapedAt,
    })
  }

  return offers
}

export function categorySearchPath(categoryUrl: string) {
  const pathname = new URL(categoryUrl).pathname.replace(/^\/|\/$/g, "")
  return pathname
    .split("/")
    .filter(Boolean)
    .map((part, index) => `category-${index + 1}/${part}`)
    .join("/")
}

export function flattenCategoryLeaves(categories: VtexCategory[]): VtexCategory[] {
  const leaves: VtexCategory[] = []

  for (const category of categories) {
    if (category.children?.length) {
      leaves.push(...flattenCategoryLeaves(category.children))
    } else {
      leaves.push(category)
    }
  }

  return leaves
}

export class VtexCatalogClient {
  constructor(
    private readonly store: VtexStore,
    private readonly delayMs = DEFAULT_DELAY_MS
  ) {}

  async searchQuery(query: string, page: number) {
    const url = new URL(
      "/api/io/_v/api/intelligent-search/product_search",
      this.store.baseUrl
    )
    url.searchParams.set("query", query)
    url.searchParams.set("page", String(page))
    url.searchParams.set("count", String(PAGE_SIZE))
    return this.fetchJson<VtexSearchResponse>(url)
  }

  async searchPath(path: string, page: number) {
    const url = new URL(
      `/api/io/_v/api/intelligent-search/product_search/${path}`,
      this.store.baseUrl
    )
    url.searchParams.set("page", String(page))
    url.searchParams.set("count", String(PAGE_SIZE))
    return this.fetchJson<VtexSearchResponse>(url)
  }

  async facets(path: string) {
    const url = new URL(
      `/api/io/_v/api/intelligent-search/facets/${path}`,
      this.store.baseUrl
    )
    const data = await this.fetchJson<{ facets: Facet[] }>(url)
    return data.facets ?? []
  }

  async categoryTree(depth = 3) {
    const url = new URL(
      `/api/catalog_system/pub/category/tree/${depth}`,
      this.store.baseUrl
    )
    return this.fetchJson<VtexCategory[]>(url)
  }

  /**
   * Up to PAGE_SIZE products (all their SKUs) by VTEX productId, in one request.
   * Products no longer in the store are left out. This API doesn't return the
   * specifications the search API does (active ingredient, MS registry): use it
   * for prices and availability only.
   */
  async productsByIds(productIds: string[]) {
    const url = new URL(
      "/api/catalog_system/pub/products/search",
      this.store.baseUrl
    )
    for (const id of productIds) {
      url.searchParams.append("fq", `productId:${id}`)
    }
    url.searchParams.set("_from", "0")
    url.searchParams.set("_to", String(PAGE_SIZE - 1))
    return this.fetchJson<VtexProduct[]>(url)
  }

  async *paginateQuery(query: string) {
    yield* this.paginate((page) => this.searchQuery(query, page))
  }

  async *paginatePath(
    path: string
  ): AsyncGenerator<{
    path: string
    page: number
    total: number
    products: VtexProduct[]
  }> {
    const first = await this.searchPath(path, 1)
    const total = first.recordsFiltered
    const pageCount = Math.ceil(total / PAGE_SIZE)

    if (pageCount > MAX_PAGES) {
      const splitValues = await this.splitValues(path)
      if (splitValues.length === 0) {
        yield { path, page: 1, total, products: first.products }
        return
      }

      for (const facet of splitValues) {
        yield* this.paginatePath(`${path}/${facet.key}/${facet.value}`)
      }
      return
    }

    yield { path, page: 1, total, products: first.products }
    for (let page = 2; page <= pageCount; page += 1) {
      const result = await this.searchPath(path, page)
      yield { path, page, total, products: result.products }
    }
  }

  private async *paginate(
    fetchPage: (page: number) => Promise<VtexSearchResponse>
  ) {
    const first = await fetchPage(1)
    const total = first.recordsFiltered
    const pageCount = Math.min(MAX_PAGES, Math.ceil(total / PAGE_SIZE) || 1)
    yield { path: "query", page: 1, total, products: first.products }

    for (let page = 2; page <= pageCount; page += 1) {
      const result = await fetchPage(page)
      yield { path: "query", page, total, products: result.products }
    }
  }

  private async splitValues(path: string) {
    const facets = await this.facets(path)
    const preferredKeys = ["category-3", "category-2", "brand"]
    const currentKeys = new Set(
      path.split("/").filter((_, index) => index % 2 === 0)
    )

    for (const key of preferredKeys) {
      if (currentKeys.has(key)) continue
      const values = facets.find((facet) => facet.key === key)?.values ?? []
      const usable = values.filter((value) => value.quantity > 0)
      if (usable.length > 1) return usable
    }

    return []
  }

  private async fetchJson<T>(url: URL): Promise<T> {
    let lastError: Error | null = null

    for (let attempt = 0; attempt < 5; attempt += 1) {
      if (this.delayMs > 0) await sleep(this.delayMs)

      let response: Response
      try {
        response = await fetch(url, {
          headers: {
            Accept: "application/json",
            Referer: `${this.store.baseUrl}/`,
            "User-Agent":
              "Mozilla/5.0 (compatible; WebFarmaCatalog/0.1; +https://webfarmaapp.vercel.app)",
          },
          signal: AbortSignal.timeout(60_000),
        })
      } catch (error) {
        // Network failures and timeouts are transient: back off and retry.
        lastError = error instanceof Error ? error : new Error(String(error))
        await sleep(2000 * (attempt + 1))
        continue
      }

      if (response.ok) {
        try {
          return (await response.json()) as T
        } catch (error) {
          // The body can stall or be cut off after the headers arrive.
          lastError = error instanceof Error ? error : new Error(String(error))
          await sleep(2000 * (attempt + 1))
          continue
        }
      }

      lastError = new Error(`${response.status} ${response.statusText} for ${url}`)
      if (response.status === 429 || response.status >= 500) {
        await sleep(1000 * (attempt + 1))
        continue
      }
      throw lastError
    }

    throw lastError ?? new Error(`Failed to fetch ${url}`)
  }
}
