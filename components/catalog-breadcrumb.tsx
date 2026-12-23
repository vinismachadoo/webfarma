import { Fragment } from "react"
import { JsonLd } from "@/components/json-ld"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { breadcrumbJsonLd } from "@/lib/seo"

/**
 * The trail from the catalog down to the current page, the last item, both
 * shown and as BreadcrumbList JSON-LD.
 */
export function CatalogBreadcrumb({
  trail,
}: {
  trail: Array<{ name: string; path: string }>
}) {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(trail)} />
      <Breadcrumb>
        <BreadcrumbList>
          {trail.map((item, index) => (
            <Fragment key={item.path}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              <BreadcrumbItem>
                {index === trail.length - 1 ? (
                  <BreadcrumbPage className="line-clamp-1">
                    {item.name}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink href={item.path}>{item.name}</BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>
    </>
  )
}
