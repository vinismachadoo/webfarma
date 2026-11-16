import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.vtexassets.com" },
      { protocol: "https", hostname: "**.vteximg.com.br" },
    ],
  },
}

export default nextConfig
