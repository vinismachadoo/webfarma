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

export function PwaInstallPrompt() {
  const ref = useRef<PWAInstallElement | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return

    // showDialog() resets the library's "hide" flag, so never call it after a dismiss.
    const openWhenReady = () => {
      if (el.isUnderStandaloneMode) return
      if (readHideInstallPreference()) return
      el.showDialog()
    }

    el.addEventListener(INSTALL_AVAILABLE, openWhenReady)
    return () => el.removeEventListener(INSTALL_AVAILABLE, openWhenReady)
  }, [])

  return (
    <pwa-install
      description="Compare preços de farmácia antes de comprar"
      icon="/favicon-96x96.png"
      manifestUrl="/manifest.webmanifest"
      name="Farmadiff"
      ref={ref}
      use-local-storage="true"
    />
  )
}
