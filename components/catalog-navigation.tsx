"use client"

import { createContext, useContext, useTransition, type ReactNode } from "react"
import { useRouter } from "next/navigation"

type CatalogNavigationValue = {
  isPending: boolean
  push: (href: string) => void
}

const CatalogNavigationContext = createContext<CatalogNavigationValue | null>(
  null
)

/**
 * Runs client navigations between searches (filters, sort, page size) in a
 * transition, so the results area can show its loading state until the next
 * results arrive. The results render in the first HTML, outside Suspense, so
 * this replaces the fallback the Suspense boundary used to show.
 */
export function CatalogNavigation({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const push = (href: string) => startTransition(() => router.push(href))

  return (
    <CatalogNavigationContext value={{ isPending, push }}>
      {children}
    </CatalogNavigationContext>
  )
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
