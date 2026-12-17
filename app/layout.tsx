import type { Metadata, Viewport } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import Script from "next/script"

import "./globals.css"
import { DevTools } from "@/components/dev-tools"
import { PwaInstallPrompt } from "@/components/pwa-install-prompt"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "cn"
import { TooltipProvider } from "@/components/ui/tooltip"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })

export const metadata: Metadata = {
  metadataBase: new URL("https://webfarmaapp.vercel.app"),
  title: {
    default: "WebFarma",
    template: "%s · WebFarma",
  },
  description:
    "Compare preços de farmácia e compre pelo menor valor nas redes Pague Menos, Venancio, Pacheco, São Paulo, Indiana e Drogasmil.",
  icons: {
    icon: [{ url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "WebFarma",
  },
}

export const viewport: Viewport = {
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        inter.variable
      )}
    >
      <body>
        <TooltipProvider>
          <ThemeProvider>
            <PwaInstallPrompt />
            <DevTools />
            {children}
          </ThemeProvider>
        </TooltipProvider>
        <Script
          data-website-id="2b5n334t515n322o"
          defer
          src="https://minilytics.vinismachadoo.workers.dev/js/script.js"
          strategy="afterInteractive"
        />
      </body>
    </html>
  )
}
