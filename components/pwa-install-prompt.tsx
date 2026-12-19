"use client"

import type { PWAInstallElement } from "@khmyznikov/pwa-install"
import "@khmyznikov/pwa-install"
import { useLayoutEffect, useRef } from "react"

function labelClose(el: HTMLElement) {
  el.shadowRoot
    ?.querySelectorAll("button.close:not([aria-label])")
    .forEach((button) => button.setAttribute("aria-label", "Fechar"))
}

export function PwaInstallPrompt() {
  const ref = useRef<PWAInstallElement | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    // The dialog's close button is an icon with no accessible name. Label it
    // after the element's first render, and again whenever it re-renders.
    const observer = new MutationObserver(() => labelClose(el))
    const watchClose = () => {
      if (!el.shadowRoot) return
      labelClose(el)
      observer.observe(el.shadowRoot, { childList: true, subtree: true })
    }
    customElements
      .whenDefined("pwa-install")
      .then(() => el.updateComplete)
      .then(() => {
        if (!el.shadowRoot) return
        labelClose(el)
        observer.observe(el.shadowRoot, { childList: true, subtree: true })
        // The visitor asked for the install guide, so open the dialog even if
        // they dismissed it before. It only renders where installing is possible.
        el.showDialog()
      })

    return () => observer.disconnect()
  }, [])

  return (
    <pwa-install
      description="Compare preços de farmácia antes de comprar"
      icon="/favicon-96x96.png"
      manifest-url="/manifest.webmanifest"
      name="WebFarma"
      ref={ref}
      use-local-storage="true"
    />
  )
}
