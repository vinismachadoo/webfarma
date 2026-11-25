"use client"

import { Agentation } from "agentation"

/** Visual feedback toolbar for coding agents; only rendered in development. */
export function DevTools() {
  if (process.env.NODE_ENV !== "development") return null
  return <Agentation />
}
