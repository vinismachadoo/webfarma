import { PillIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative flex size-6 items-center justify-center rounded-sm bg-[linear-gradient(45deg,var(--color-red-500)_50%,var(--color-yellow-300)_50%)]",
        className
      )}
    >
      <PillIcon
        aria-hidden
        className="size-[66%] fill-current text-neutral-950 [clip-path:polygon(0_0,100%_0,100%_100%)]"
      />
      <PillIcon
        aria-hidden
        className="absolute size-[66%] fill-current text-white [clip-path:polygon(0_0,0_100%,100%_100%)]"
      />
    </span>
  )
}
