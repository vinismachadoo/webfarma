import { PharmacyLogo } from "@/components/pharmacy-logo"
import { Skeleton } from "@/components/ui/skeleton"
import { countOffers, countOffersByPharmacy } from "@/lib/db/catalog"
import { PHARMACIES, PHARMACY_LIST } from "@/lib/pharmacies"

const sectionClass = "border-y bg-card/50 px-4 py-8 sm:px-6"
const innerClass =
  "mx-auto flex max-w-xs flex-col items-center gap-6 text-center"

export async function LandingNumbers() {
  const [total, byPharmacy] = await Promise.all([
    countOffers(),
    countOffersByPharmacy(),
  ])

  return (
    <section aria-label="Catálogo em números" className={sectionClass}>
      <div className={innerClass}>
        <div>
          <p className="text-3xl font-semibold tabular-nums">
            {total.toLocaleString("pt-BR")}
          </p>
          <p className="text-sm text-muted-foreground">ofertas no catálogo</p>
        </div>
        <ul className="flex w-full flex-col gap-2">
          {byPharmacy.map((row) => (
            <li className="flex items-center gap-3" key={row.pharmacy}>
              <PharmacyLogo size="sm" slug={row.pharmacy} />
              <span className="flex-1 text-left text-sm text-muted-foreground">
                {PHARMACIES[row.pharmacy].shortName}
              </span>
              <span className="text-sm font-medium tabular-nums">
                {row.count.toLocaleString("pt-BR")}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function LandingNumbersSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Carregando catálogo em números"
      className={sectionClass}
    >
      <div className={innerClass}>
        <div className="flex flex-col items-center gap-2">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-4 w-36" />
        </div>
        <ul className="flex w-full flex-col gap-2">
          {PHARMACY_LIST.map((pharmacy) => (
            <li className="flex items-center gap-3" key={pharmacy.slug}>
              <Skeleton className="size-7" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-12" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
