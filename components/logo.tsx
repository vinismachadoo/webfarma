import { PillIcon } from "lucide-react"
import { cn } from "cn"

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative flex size-6 items-center justify-center rounded-sm bg-red-500",
        className
      )}
    >
      <PillIcon aria-hidden className="size-[56%] text-white" />
    </span>
  )
}
