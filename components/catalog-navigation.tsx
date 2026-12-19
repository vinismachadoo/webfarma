"use client"

import { createContext, useContext, useTransition, type ReactNode } from "react"
import { useRouter } from "next/navigation"

type CatalogNavigationValue = {
  isPending: boolean
  push: (href: string) => void
  openProduct: (href: string) => void
}

const CatalogNavigationContext = createContext<CatalogNavigationValue | null>(
  null
)

/**
 * Runs client navigations from the catalog in transitions, so the page can
 * show a loading state until the next page arrives: the searching state for
 * filter, sort and page-size changes, and `productFallback` while a product
 * opens. Results and product pages render in the first HTML, outside
 * Suspense, so this replaces the fallbacks their boundaries used to show.
 */
export function CatalogNavigation({
  children,
  productFallback,
}: {
  children: ReactNode
  productFallback: ReactNode
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [isOpeningProduct, startOpeningProduct] = useTransition()
  const push = (href: string) => startTransition(() => router.push(href))
  const openProduct = (href: string) =>
    startOpeningProduct(() => router.push(href))

  return (
    <CatalogNavigationContext value={{ isPending, push, openProduct }}>
      {isOpeningProduct ? productFallback : children}
    </CatalogNavigationContext>
  )
}

export function useOpenProduct() {
  return useContext(CatalogNavigationContext)?.openProduct ?? null
}

export function useCatalogPush() {
  const router = useRouter()
  return useContext(CatalogNavigationContext)?.push ?? router.push
}

export function CatalogPending({
  fallback,
  children,
}: {
  fallback: ReactNode
  children: ReactNode
}) {
  const isPending = useContext(CatalogNavigationContext)?.isPending ?? false
  return isPending ? fallback : children
}
