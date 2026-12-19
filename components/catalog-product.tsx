import Image from "next/image"
import Link from "next/link"
import { ArrowDownIcon } from "lucide-react"
import { useOpenProduct } from "@/components/catalog-navigation"
import { PharmacyLogo } from "@/components/pharmacy-logo"
import {
  cheapestOffer,
  collectImages,
  discountPercent,
  formatPrice,
  productHref,
} from "@/lib/catalog/format"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ViewMode } from "@/lib/catalog/refine"
import { PHARMACIES } from "@/lib/pharmacies"
import type { ComparisonGroup } from "@/lib/scrapers/types"
import { cn } from "cn"

export function CatalogProduct({
  group,
  layout = null,
}: {
  group: ComparisonGroup
  layout?: ViewMode | null
}) {
  const grid = layout === "grade"
  const auto = layout === null
  const image = collectImages(group)[0]
  const best = cheapestOffer(group)
  const inStock = group.offers.some(
    (offer) => offer.available && offer.price != null
  )
  const discount = best ? discountPercent(best) : null
  const hasListPrice =
    best?.listPrice != null && best.price != null && best.listPrice > best.price
  const openProduct = useOpenProduct()
  const href = productHref(group.key)

  return (
    <Link
      className={cn(
        "group/product flex h-full gap-3 rounded-2xl bg-card p-2.5 ring-1 ring-foreground/10 transition-shadow outline-none hover:ring-foreground/25 focus-visible:ring-3 focus-visible:ring-ring/50",
        grid
          ? "flex-col"
          : auto
            ? "items-center md:flex-col md:items-stretch"
            : "items-center"
      )}
      href={href}
      onNavigate={(event) => {
        // Let the catalog show the product skeleton while the page loads.
        if (!openProduct) return
        event.preventDefault()
        openProduct(href)
      }}
    >
      <div
        className={cn(
          "relative aspect-square shrink-0 overflow-hidden rounded-xl bg-white",
          grid
            ? "w-full"
            : auto
              ? "w-24 sm:w-32 md:w-full"
              : "w-24 sm:w-32"
        )}
      >
        {image ? (
          <Image
            alt={group.name}
            className={cn("object-contain p-2", !inStock && "opacity-60 grayscale")}
            fill
            sizes={grid || auto ? "(min-width: 1280px) 16vw, (min-width: 768px) 25vw, 128px" : "128px"}
            src={image}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">
            Sem foto
          </span>
        )}
        {discount ? (
          <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-full bg-emerald-700 px-2 py-0.5 text-xs font-semibold text-white">
            <ArrowDownIcon className="size-3" aria-hidden />
            {discount}%
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <ul
          aria-label="Farmácias com este produto"
          className="flex items-center gap-1"
        >
          {group.offers.map((offer) => (
            <li className="flex" key={`${offer.pharmacy}-${offer.skuId}`}>
              <Tooltip>
                <TooltipTrigger render={<span className="flex" />}>
                  <PharmacyLogo
                    size="xs"
                    slug={offer.pharmacy}
                    unavailable={!offer.available || offer.price == null}
                  />
                  <span className="sr-only">
                    {PHARMACIES[offer.pharmacy].name}
                  </span>
                </TooltipTrigger>
                <TooltipContent>{PHARMACIES[offer.pharmacy].name}</TooltipContent>
              </Tooltip>
            </li>
          ))}
        </ul>

        <h2 className="line-clamp-2 text-xs leading-snug font-medium text-pretty group-hover/product:underline sm:text-sm">
          {group.name}
        </h2>

        {group.brand ? (
          <p className="truncate text-xs text-muted-foreground">{group.brand}</p>
        ) : null}

        <div className={cn("mt-auto", !grid && !auto && "sm:pt-1")}>
          {hasListPrice ? (
            <p className="text-xs text-muted-foreground line-through tabular-nums">
              {formatPrice(best.listPrice)}
            </p>
          ) : null}
          <p className="text-base font-semibold tracking-tight tabular-nums">
            {formatPrice(group.cheapestPrice)}
          </p>
        </div>
      </div>
    </Link>
  )
}
