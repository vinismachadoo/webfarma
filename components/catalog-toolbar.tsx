"use client"

import { useId } from "react"
import dynamic from "next/dynamic"
import { LayoutGridIcon, ListIcon } from "lucide-react"
import { cn } from "cn"
import { useCatalogPush } from "@/components/catalog-navigation"
import { PharmacyLogo } from "@/components/pharmacy-logo"
import { buttonVariants } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  SORT_LABELS,
  SORT_ORDERS,
  catalogSearchHref,
  type CatalogRefine,
  type PriceBin,
} from "@/lib/catalog/refine"
import { PHARMACY_LIST } from "@/lib/pharmacies"
import type { PharmacySlug } from "@/lib/scrapers/types"

// Pulls in recharts, which only the search results need.
const PriceFilter = dynamic(() =>
  import("@/components/price-filter").then((mod) => mod.PriceFilter)
)

export function CatalogToolbar({
  query,
  refine,
  bounds,
  bins,
}: {
  query: string
  refine: CatalogRefine
  bounds: { min: number; max: number } | null
  bins: PriceBin[]
}) {
  const navigate = useCatalogPush()
  const uid = useId()
  const checkedPharmacies = refine.pharmacies.length
    ? refine.pharmacies
    : PHARMACY_LIST.map((pharmacy) => pharmacy.slug)

  function push(next: CatalogRefine) {
    navigate(catalogSearchHref(query, next))
  }

  function togglePharmacy(slug: PharmacySlug, checked: boolean) {
    const next = checked
      ? [...checkedPharmacies, slug]
      : checkedPharmacies.filter((item) => item !== slug)
    if (next.length === 0) return
    push({
      ...refine,
      pharmacies: next.length === PHARMACY_LIST.length ? [] : next,
    })
  }

  function commitPrice(next: [number, number]) {
    if (!bounds) return
    const [min, max] = next
    push({
      ...refine,
      minPrice: min <= bounds.min ? null : min,
      maxPrice: max >= bounds.max ? null : max,
    })
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-xs font-medium">Ordenar</legend>
        <RadioGroup
          aria-label="Ordenar"
          onValueChange={(value) =>
            push({ ...refine, sort: value as CatalogRefine["sort"] })
          }
          value={refine.sort}
        >
          {SORT_ORDERS.map((order) => {
            const id = `${uid}-ordem-${order}`
            return (
              <div className="flex items-center gap-2" key={order}>
                <RadioGroupItem id={id} value={order} />
                <Label className="flex-1 font-normal" htmlFor={id}>
                  {SORT_LABELS[order]}
                </Label>
              </div>
            )
          })}
        </RadioGroup>
      </fieldset>

      <fieldset className="grid min-w-0 gap-2">
        <legend className="mb-1 text-xs font-medium">Farmácias</legend>
        {PHARMACY_LIST.map((pharmacy) => {
          const id = `${uid}-farmacia-${pharmacy.slug}`
          return (
            <div className="flex items-center gap-2" key={pharmacy.slug}>
              <Checkbox
                checked={checkedPharmacies.includes(pharmacy.slug)}
                id={id}
                onCheckedChange={(checked) =>
                  togglePharmacy(pharmacy.slug, checked)
                }
              />
              <Label className="flex-1 gap-2 font-normal" htmlFor={id}>
                <PharmacyLogo size="xs" slug={pharmacy.slug} />
                <span translate="no">{pharmacy.shortName}</span>
              </Label>
            </div>
          )
        })}
      </fieldset>

      {bounds && bounds.max > bounds.min ? (
        <PriceFilter
          bins={bins}
          bounds={bounds}
          onCommit={commitPrice}
          value={[
            refine.minPrice ?? bounds.min,
            refine.maxPrice ?? bounds.max,
          ]}
        />
      ) : null}
    </div>
  )
}

export function ViewToggle({
  query,
  refine,
  page,
}: {
  query: string
  refine: CatalogRefine
  page: number
}) {
  const options = [
    { view: "lista", label: "Lista", Icon: ListIcon },
    { view: "grade", label: "Grade", Icon: LayoutGridIcon },
  ] as const

  return (
    <nav
      aria-label="Modo de exibição"
      className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5"
    >
      {options.map(({ view, label, Icon }) => {
        const auto = refine.view === null
        const active = refine.view === view
        const states = {
          on: "bg-primary text-primary-foreground",
          off: "bg-transparent text-foreground",
          onFromMd: "md:bg-primary md:text-primary-foreground",
          offFromMd: "md:bg-transparent md:text-foreground",
        }
        return (
          <a
            aria-current={active ? "true" : undefined}
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              auto
                ? view === "lista"
                  ? `${states.on} ${states.offFromMd}`
                  : `${states.off} ${states.onFromMd}`
                : active
                  ? states.on
                  : states.off
            )}
            href={catalogSearchHref(query, { ...refine, view }, page)}
            key={view}
            title={label}
          >
            <Icon aria-hidden />
            <span className="sr-only">{label}</span>
          </a>
        )
      })}
    </nav>
  )
}

export function ClearFiltersLink({
  query,
  refine: { view, limit },
}: {
  query: string
  refine: CatalogRefine
}) {
  return (
    <a
      className={buttonVariants({ variant: "ghost", size: "xs" })}
      href={catalogSearchHref(query, { view, limit })}
    >
      Limpar filtros
    </a>
  )
}
