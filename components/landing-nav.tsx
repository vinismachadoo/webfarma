"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

type NavLink = { href: string; label: string }

export function LandingNav({
  links,
  className,
}: {
  links: NavLink[]
  className?: string
}) {
  const [active, setActive] = useState<string | null>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({})

  // Scroll spy: the active section is the last one whose top has passed
  // roughly the upper third of the viewport.
  useEffect(() => {
    const ids = links.map((link) => link.href.slice(1))
    let frame = 0

    function update() {
      frame = 0
      const line = window.innerHeight * 0.35
      let current: string | null = null
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= line) current = id
      }
      setActive(current)
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [links])

  // The pill follows a measured element, so its geometry is written to the
  // DOM directly (it cannot be expressed as a static class).
  useLayoutEffect(() => {
    const pill = pillRef.current
    const el = active ? itemRefs.current[active] : null
    if (!pill) return
    if (el) {
      pill.style.transform = `translateX(${el.offsetLeft}px)`
      pill.style.width = `${el.offsetWidth}px`
    }
    pill.dataset.visible = el ? "true" : "false"
  }, [active])

  return (
    <nav
      aria-label="Principal"
      className={cn(
        "relative items-center gap-1 rounded-xl bg-muted p-1 text-sm",
        className
      )}
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-0 rounded-lg bg-background opacity-0 shadow-sm ring-1 ring-foreground/5 transition-[transform,width,opacity] duration-300 ease-out data-[visible=true]:opacity-100 motion-reduce:transition-none"
        ref={pillRef}
      />
      {links.map((link) => {
        const id = link.href.slice(1)
        return (
          <a
            aria-current={active === id ? "location" : undefined}
            className={cn(
              "relative rounded-lg px-3 py-1.5 transition-colors",
              active === id
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
            href={link.href}
            key={link.href}
            onClick={() => setActive(id)}
            ref={(node) => {
              itemRefs.current[id] = node
            }}
          >
            {link.label}
          </a>
        )
      })}
    </nav>
  )
}
