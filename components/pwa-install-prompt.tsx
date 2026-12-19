"use client"

import type { PWAInstallElement } from "@khmyznikov/pwa-install"
import "@khmyznikov/pwa-install"
import { useLayoutEffect, useRef } from "react"

const INSTALL_AVAILABLE = "pwa-install-available-event"

// Same storage key the web component uses when the user dismisses the dialog.
const PWA_HIDE_INSTALL_KEY = "pwa-hide-install"

function readHideInstallPreference() {
  try {
    return (
      window.sessionStorage.getItem(PWA_HIDE_INSTALL_KEY) === "true" ||
      window.localStorage.getItem(PWA_HIDE_INSTALL_KEY) === "true"
    )
  } catch {
    return false
  }
}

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
      .then(watchClose)

    // showDialog() resets the library's "hide" flag, so never call it after a dismiss.
    const openWhenReady = () => {
      watchClose()
      if (el.isUnderStandaloneMode) return
      if (readHideInstallPreference()) return
      el.showDialog()
    }

    el.addEventListener(INSTALL_AVAILABLE, openWhenReady)
    return () => {
      observer.disconnect()
      el.removeEventListener(INSTALL_AVAILABLE, openWhenReady)
    }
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
