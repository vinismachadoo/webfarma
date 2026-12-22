import { ImageResponse } from "next/og"
import { PHARMACIES } from "@/lib/pharmacies"
import { SITE_NAME } from "@/lib/site"

// The preview shown when the site is shared (WhatsApp, X, Slack…). Product
// pages replace it with the product photo. It uses next/og's default font,
// which has a single weight, so there is no bold.
export const alt = `${SITE_NAME}: compare preços de farmácia antes de comprar`
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Tailwind's red-500, the logo's color (components/logo.tsx).
const RED = "#fb2c36"

export default function OpenGraphImage() {
  const pharmacies = Object.values(PHARMACIES).map((pharmacy) => pharmacy.name)
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 80,
        background: "#ffffff",
        color: "#0a0a0a",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: 20,
            background: RED,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* lucide-react's PillIcon */}
          <svg
            fill="none"
            height="50"
            stroke="#ffffff"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="50"
          >
            <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
            <path d="m8.5 8.5 7 7" />
          </svg>
        </div>
        <div style={{ fontSize: 52 }}>{SITE_NAME}</div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 24,
        }}
      >
        <div
          style={{
            fontSize: 76,
            lineHeight: 1.05,
            letterSpacing: -2,
          }}
        >
          Compare preços de farmácia antes de comprar
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            columnGap: 14,
            fontSize: 30,
            color: "#525252",
            lineHeight: 1.4,
          }}
        >
          {/* The separator ends each name, so a line never starts with one. */}
          {pharmacies.map((name, index) => (
            <span key={name}>
              {index < pharmacies.length - 1 ? `${name} ·` : name}
            </span>
          ))}
        </div>
      </div>
    </div>,
    size
  )
}
