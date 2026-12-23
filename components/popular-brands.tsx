import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { brandHref } from "@/lib/catalog/format"
import { listCatalogPages } from "@/lib/db/catalog"

/**
 * The brands with the most compared products, for the landing page. Besides
 * a shortcut for visitors, these links are how crawlers reach the catalog: the
 * home page links to nothing else in it, and search results are noindexed.
 */
export async function PopularBrands() {
  const brands = await listCatalogPages("brand", {
    minProducts: 1,
    order: "products",
    limit: 24,
  })
  if (brands.length === 0) return null

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <ul className="flex flex-wrap justify-center gap-2">
        {brands.map((brand) => (
          <li key={brand.slug}>
            <Link
              className="inline-flex h-9 items-center gap-2 rounded-full bg-card px-4 text-sm font-medium ring-1 ring-foreground/10 transition-colors hover:bg-muted"
              href={brandHref(brand.slug)}
              prefetch={false}
            >
              {brand.name}
              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                {brand.products.toLocaleString("pt-BR")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-2">
        <Link className={buttonVariants({ variant: "outline" })} href="/marcas">
          Ver todas as marcas
          <ArrowRightIcon data-icon="inline-end" />
        </Link>
        <Link
          className={buttonVariants({ variant: "ghost" })}
          href="/principios-ativos"
        >
          Buscar por princípio ativo
          <ArrowRightIcon data-icon="inline-end" />
        </Link>
      </div>
    </div>
  )
}
