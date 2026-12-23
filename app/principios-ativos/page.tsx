import { catalogIndexRoute } from "@/components/catalog-index-route"

// Read when requested: preview builds have no DATABASE_URL, and the list
// changes with every scrape.
export const dynamic = "force-dynamic"

const route = catalogIndexRoute("ingredient")

export const metadata = route.metadata
export default route.CatalogIndexRoute
