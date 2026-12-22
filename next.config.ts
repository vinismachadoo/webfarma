import type { NextConfig } from "next"
import { HTML_LIMITED_BOT_UA_RE_STRING } from "next/dist/shared/lib/router/utils/is-bot"

// Next streams the metadata of dynamic pages after the <head> (title,
// description, canonical) unless the user agent is on its list of bots that
// can't run JavaScript. AI crawlers aren't on it and don't run JavaScript
// either, so they would miss the metadata: add them to Next's own list. Today
// the pages await their data before the <head> goes out anyway; this keeps it
// so once a loading.tsx or a Suspense boundary lets the shell go out first.
// The list is imported from inside Next: if a Next upgrade moves it, the
// config fails to load and the build stops, rather than silently drifting.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Amazonbot",
  "CCBot",
  "meta-externalagent",
  "meta-externalfetcher",
  "meta-webindexer",
  "Bytespider",
  "DuckAssistBot",
  "MistralAI-User",
]

const nextConfig: NextConfig = {
  htmlLimitedBots: new RegExp(
    [HTML_LIMITED_BOT_UA_RE_STRING, ...AI_CRAWLERS].join("|")
  ),
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.vtexassets.com" },
      { protocol: "https", hostname: "**.vteximg.com.br" },
    ],
  },
}

export default nextConfig
