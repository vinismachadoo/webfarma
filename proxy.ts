import type { NextFetchEvent, NextRequest } from "next/server"

const BOT_UA =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|chatgpt-user|claude-user|perplexity|bytespider/i

// Crawlers don't run JavaScript, so the browser script can't see them:
// report them to Minilytics from the server, without delaying the response.
export function proxy(request: NextRequest, event: NextFetchEvent) {
  const ua = request.headers.get("user-agent") || ""
  if (process.env.MINILYTICS_API_KEY && BOT_UA.test(ua)) {
    event.waitUntil(
      fetch("https://minilytics.vinismachadoo.workers.dev/api/v1/bots", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.MINILYTICS_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: request.url, user_agent: ua }),
      }).catch(() => {})
    )
  }
}

export const config = {
  // Pages only: skip API routes, Next internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
}
