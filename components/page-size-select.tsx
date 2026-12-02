"use client"

import { useRouter } from "next/navigation"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  PAGE_SIZES,
  catalogSearchHref,
  type CatalogRefine,
  type PageSize,
} from "@/lib/catalog/refine"
import * as React from "react"

const label = (size: PageSize) => `${size}`

export function PageSizeSelect({
  query,
  refine,
}: {
  query: string
  refine: CatalogRefine
}) {
  const router = useRouter()

  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      Por página:
      <Select<PageSize>
        onValueChange={(limit) => {
          if (limit === null) return
          // No page in the href: a new size starts over from page 1.
          router.push(catalogSearchHref(query, { ...refine, limit }))
        }}
        value={refine.limit}
      >
        <SelectTrigger aria-label="Produtos por página">
          <SelectValue>{label}</SelectValue>
        </SelectTrigger>
        <SelectContent
          className="min-w-fit"
          align="end"
          alignItemWithTrigger={false}
        >
          {PAGE_SIZES.map((size) => (
            <SelectItem key={size} value={size}>
              {label(size)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
