import Link from "next/link"
import { SearchIcon } from "lucide-react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
} from "@/components/ui/input-group"
import { cn } from "cn"
import { Label } from "@/components/ui/label"
import { LandingNav } from "@/components/landing-nav"
import { Logo } from "@/components/logo"
import { SearchInput } from "@/components/search-input"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  DEFAULT_PAGE_SIZE,
  type CatalogRefine,
} from "@/lib/catalog/refine"

export function SearchForm({
  query = "",
  refine,
  id,
  className,
  large = false,
  placeholder,
}: {
  query?: string
  refine?: CatalogRefine
  id: string
  className?: string
  large?: boolean
  placeholder?: string
}) {
  return (
    <form action="/" className={className} method="get" role="search">
      <Label className="sr-only" htmlFor={id}>
        Buscar no catálogo
      </Label>
      {refine?.view ? (
        <input name="visao" type="hidden" value={refine.view} />
      ) : null}
      {refine?.sort && refine.sort !== "preco" ? (
        <input name="ordem" type="hidden" value={refine.sort} />
      ) : null}
      {refine && refine.limit !== DEFAULT_PAGE_SIZE ? (
        <input name="limite" type="hidden" value={refine.limit} />
      ) : null}
      {refine?.pharmacies.map((pharmacy) => (
        <input key={pharmacy} name="rede" type="hidden" value={pharmacy} />
      ))}
      <InputGroup className={cn("mx-auto max-w-2xl", "[&_input]:text-sm",
          large ? "h-10 bg-background shadow-sm" : "h-9")}>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <SearchInput
          defaultValue={query}
          id={id}
          key={query}
          placeholder={placeholder}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="sm" type="submit" variant="default">
            Buscar
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}

export function MobileSearch(props: {
  query?: string
  refine?: CatalogRefine
}) {
  return (
    <SearchForm
      {...props}
      className="md:hidden"
      id="catalog-search-mobile"
    />
  )
}

export function SiteHeader({
  query = "",
  refine,
  links,
}: {
  query?: string
  refine?: CatalogRefine
  /** When set, replaces the search field with anchor links (landing page). */
  links?: Array<{ href: string; label: string }>
}) {
  return (
    <header className="sticky top-0 z-50 flex h-(--header-height) w-full items-center border-b bg-card/95 backdrop-blur">
      <div className="relative flex w-full items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <Link
          className="flex shrink-0 items-center gap-2 text-base font-semibold tracking-tight"
          href="/"
        >
          <Logo />
          Farmadiff
        </Link>

        {links ? (
          <LandingNav
            className="absolute left-1/2 hidden -translate-x-1/2 md:flex"
            links={links}
          />
        ) : (
          <SearchForm
            className="hidden min-w-0 flex-1 md:block"
            id="catalog-search"
            query={query}
            refine={refine}
          />
        )}

        <div className={cn("ml-auto", !links && "md:ml-0")}>
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
