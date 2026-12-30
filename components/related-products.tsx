import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"
import { ProductGrid } from "@/components/product-grid"
import { SameIngredientNotice } from "@/components/same-ingredient-notice"
import { catalogPageHref } from "@/lib/catalog/format"
import {
  listCatalogPageProducts,
  listSameIngredientProducts,
} from "@/lib/db/cached"
import type { CatalogPage } from "@/lib/db/catalog"
import { joinNames } from "@/lib/seo"

const LIMIT = 6

/**
 * Other products with the same molecules, all of them and no other; for a
 * product without an active ingredient, or alone with it, more of its brand.
 * Ingredients and brand come with their pages when those are indexed.
 */
export async function RelatedProducts({
  productKey,
  ingredients,
  brand,
}: {
  productKey: string
  ingredients: Array<{ slug: string; name: string; page: CatalogPage | null }>
  brand: { name: string; slug: string | null; page: CatalogPage | null } | null
}) {
  const sameIngredient = await listSameIngredientProducts(
    productKey,
    ingredients.map((ingredient) => ingredient.slug),
    LIMIT
  )
  if (sameIngredient.length > 0) {
    const pages = ingredients.flatMap(({ page }) => (page ? [page] : []))
    return (
      <Related
        groups={sameIngredient}
        links={pages.map((page) => ({
          href: catalogPageHref("ingredient", page.slug),
          label: `Todos os produtos com ${page.name}`,
        }))}
        notice={<SameIngredientNotice />}
        title={`Outros produtos com ${joinNames(ingredients.map((ingredient) => ingredient.name))}`}
      />
    )
  }

  if (!brand?.slug) return null
  const sameBrand = (
    await listCatalogPageProducts("brand", brand.slug, 1, LIMIT + 1)
  )
    .filter((group) => group.key !== productKey)
    .slice(0, LIMIT)
  if (sameBrand.length === 0) return null
  return (
    <Related
      groups={sameBrand}
      links={
        brand.page
          ? [
              {
                href: catalogPageHref("brand", brand.page.slug),
                label: `Todos os produtos ${brand.page.name}`,
              },
            ]
          : []
      }
      title={`Mais produtos ${brand.name}`}
    />
  )
}

function Related({
  title,
  groups,
  links,
  notice,
}: {
  title: string
  groups: Awaited<ReturnType<typeof listCatalogPageProducts>>
  links: Array<{ href: string; label: string }>
  notice?: React.ReactNode
}) {
  return (
    <section aria-labelledby="relacionados" className="space-y-3">
      <h2 className="font-semibold tracking-tight" id="relacionados">
        {title}
      </h2>
      {notice}
      <ProductGrid groups={groups} />
      {links.length > 0 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {links.map((link) => (
            <li key={link.href}>
              <Link
                className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
                href={link.href}
                prefetch={false}
              >
                {link.label}
                <ArrowRightIcon className="size-3.5" />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
