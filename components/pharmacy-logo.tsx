import Image from "next/image"
import { PHARMACIES } from "@/lib/pharmacies"
import type { PharmacySlug } from "@/lib/scrapers/types"
import { cn } from "cn"

export function PharmacyLogo({
  slug,
  size = "md",
  className,
  unavailable = false,
}: {
  slug: PharmacySlug
  size?: "xs" | "sm" | "md"
  className?: string
  unavailable?: boolean
}) {
  const pharmacy = PHARMACIES[slug]
  const box = size === "xs" ? "size-6" : size === "sm" ? "size-7" : "size-10"

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-white ring-1 ring-foreground/10",
        box,
        className
      )}
    >
      <Image
        alt=""
        className={cn(
          "block object-contain p-1",
          unavailable && "opacity-60 grayscale"
        )}
        height={pharmacy.logoHeight}
        src={pharmacy.logo}
        width={pharmacy.logoWidth}
      />
    </span>
  )
}
