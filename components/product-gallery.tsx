"use client"

import Image from "next/image"
import { useState } from "react"
import { cn } from "cn"

export function ProductGallery({
  images,
  alt,
  unavailable = false,
}: {
  images: string[]
  alt: string
  unavailable?: boolean
}) {
  const [active, setActive] = useState(0)
  const current = images[active] ?? images[0]

  if (!current) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-2xl bg-white text-sm text-muted-foreground ring-1 ring-foreground/10">
        Sem foto
      </div>
    )
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-64 space-y-3 sm:max-w-sm lg:mx-0 lg:max-w-none">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-white ring-1 ring-foreground/10">
        <Image
          alt={alt}
          className={cn("object-contain p-4", unavailable && "opacity-60 grayscale")}
          fill
          fetchPriority="high"
          loading="eager"
          sizes="(min-width: 1024px) 480px, 100vw"
          src={current}
        />
      </div>
      {images.length > 1 ? (
        <ul className="-m-1 flex gap-2 overflow-x-auto p-1">
          {images.map((src, index) => (
            <li key={src}>
              <button
                aria-label={`Foto ${index + 1} de ${alt}`}
                aria-pressed={index === active}
                className={cn(
                  "relative size-16 overflow-hidden rounded-lg bg-white ring-1 ring-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50",
                  index === active && "ring-2 ring-primary"
                )}
                onClick={() => setActive(index)}
                type="button"
              >
                <Image
                  alt=""
                  className={cn("object-contain p-1", unavailable && "opacity-60 grayscale")}
                  fill
                  sizes="64px"
                  src={src}
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
