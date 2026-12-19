import { AppShell } from "@/components/app-shell"
import { MobileSearch, SiteHeader } from "@/components/site-header"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"

/**
 * Product page skeleton, shown while a product opens from the search results
 * (see CatalogNavigation). The product page itself renders in the first HTML.
 */
export function ProductSkeleton() {
  return (
    <AppShell header={<SiteHeader />}>
      <div
        aria-busy="true"
        className="mx-auto w-full max-w-7xl space-y-8 px-4 py-6 sm:px-6"
      >
        <MobileSearch />
        <p className="sr-only" role="status">
          Carregando produto…
        </p>

        <div aria-hidden className="flex items-center gap-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-4 w-40" />
        </div>

        <div aria-hidden className="grid gap-8 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
          <div className="space-y-3">
            <Skeleton className="aspect-square w-full rounded-2xl" />
            <div className="flex gap-2">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton className="size-16 rounded-lg" key={i} />
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-8 w-4/5" />
              <Skeleton className="h-4 w-1/3" />
            </div>

            <div className="space-y-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-9 w-40" />
              <Skeleton className="h-4 w-56" />
              <Skeleton className="mt-3 h-10 w-48" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 text-lg font-semibold tracking-tight text-muted-foreground">
                <Spinner className="size-4" />
                Buscando preços…
              </div>
              <ul className="space-y-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <li
                    className="flex items-center gap-3 rounded-xl bg-card p-3 ring-1 ring-foreground/10"
                    key={i}
                  >
                    <Skeleton className="size-10 rounded-md" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                    <Skeleton className="h-6 w-16" />
                    <Skeleton className="h-9 w-24" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
