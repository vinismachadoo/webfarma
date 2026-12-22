/**
 * Structured data for search engines and AI crawlers. Product names come from
 * the scraped stores, so `<` is escaped to keep them from closing the script tag.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
      type="application/ld+json"
    />
  )
}
