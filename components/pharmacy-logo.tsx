import Image from "next/image"
import { PHARMACIES } from "@/lib/pharmacies"
import type { PharmacySlug } from "@/lib/scrapers/types"
import { cn } from "@/lib/utils"

export function PharmacyLogo({
  slug,
  size = "md",
  className,
}: {
  slug: PharmacySlug
  size?: "xs" | "sm" | "md"
  className?: string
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
        className="block object-contain p-1"
        height={pharmacy.logoHeight}
        src={pharmacy.logo}
        width={pharmacy.logoWidth}
      />
    </span>
  )
}
