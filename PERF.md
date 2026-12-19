# Lighthouse Performance log

Goal: Performance 100 on mobile and desktop (median of 3 runs), with no visual
change (design lock: `design-lock.spec.ts`) and no drop in the other categories.

Measured against `next build && next start` on localhost:4123 (Lighthouse
13, simulated throttling). Pages: `/`, `/?q=Novalgina`,
`/produto/07891058015787`.

## Baseline (commit 8f45bf0)

Starting point already includes the earlier fixes from 4da2da5 (lazy price
filter, `manifest-url`, zoom allowed, darker primary red, eager product image).

Full report, one run per page:

| Page    | Performance | Accessibility | Best Practices | SEO |
| ------- | ----------- | ------------- | -------------- | --- |
| home    | 88          | 100           | 100            | 100 |
| busca   | 79          | 100           | 100            | 100 |
| produto | 96          | 100           | 100            | 91  |

`./lh.sh` medians (performance only):

| Page    | Mobile | Desktop | Mobile FCP / LCP |
| ------- | ------ | ------- | ---------------- |
| home    | 88     | 100     | 1.2 s / 3.9 s    |
| busca   | 82     | 100     | 1.2 s / 4.9 s    |
| produto | 97     | 100     | 1.2 s / 1.8 s    |

Top mobile items: render-blocking CSS (33 KB, ~450 ms on FCP/LCP) on every
page; on home and busca the LCP element (offer count, first product card) is
inside a `<Suspense>` boundary, so it paints only after the streamed swap and
Lighthouse counts every JS chunk on its path.

Design lock: 6 screenshots (3 pages × 390/1440), stable across two runs,
nothing masked. The pages show live database data (prices, offer counts): a
scrape during the task can break the lock without a code change.

## Stack notes

- Next.js 16.3.4 (Turbopack build), React 19.2.8, Tailwind 4, hosted on Vercel.
- `node_modules/next/dist/docs/01-app/02-guides/streaming.md` (LCP section):
  keep LCP elements outside Suspense boundaries so they render in the static
  shell; use `preload` on `next/image` for LCP images.
- `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/inlineCss.md`:
  `experimental.inlineCss` swaps the stylesheet `<link>` for a `<style>` tag in
  the HTML. Recommended for Tailwind/atomic CSS and first-time visitors; costs
  repeat visitors the separate CSS cache.
- `.../optimizePackageImports.md`: `lucide-react` and `date-fns` are already
  optimized by default.
- `.../cssChunking.md`: `'graph'` is the Turbopack-only alternative chunking.

## Loop

1. **Reverted** `experimental.inlineCss`: mobile home 88→86, busca 82→79,
   produto 97→95. The HTML grew from 24 KB to 127 KB (CSS is inlined and also
   repeated in the RSC payload), which cost more than the CSS request saved.
2. **Kept** home offer count rendered outside `<Suspense>` (it is the mobile
   LCP element): home mobile 88→100, desktop 100. FCP/LCP 1.2 s/3.9 s →
   0.8 s/0.8 s; TTFB rises to ~100 ms (the two count queries now run before the
   first byte). The skeleton no longer flashes on first load; the final page is
   identical (design lock green).
3. **Kept** search results rendered outside `<Suspense>` (the first product
   card is the mobile LCP element): busca mobile 82→99, desktop 100. FCP/LCP
   1.2 s/4.9 s → 0.8 s/0.8 s; TTFB ~210–510 ms (the search query now runs
   before the first byte). Tried first: awaiting the search at the top of the
   page while keeping the boundary; React still streamed the fallback first.
   The Suspense fallback ("Buscando resultados…") showed during filter, sort and
   page-size changes, but only when the data was slower than the first RSC
   chunk: in local runs it showed in some navigations and not others. Those
   navigations now run in a transition (`components/catalog-navigation.tsx`,
   the `startTransition` + `router.push` pattern from
   `02-guides/interactive-apps.md`) and the results area shows the same
   searching state until the new results arrive, every time. New
   `interactions.spec.ts` covers search, filters, sort, page size, view toggle,
   pagination, mobile filter drawer and the product page; design lock green.
4. **Kept** price histogram (recharts) loaded only once it is on screen
   (`components/price-histogram.tsx`, `next/dynamic` with `ssr: false` behind
   a `ResizeObserver`): busca mobile 99→100 (all three runs 100), desktop 100.
   TBT 70–150 ms → 30–70 ms. The 124 ms recharts task ran on mobile for the
   sidebar copy of the filter, which is hidden there. The server HTML never
   had the bars (the chart needs its measured width), so first paint is
   unchanged; on mobile the chart loads when the filter drawer opens.
   Interaction tests cover the chart in the desktop sidebar and in the drawer.
5. **Kept** product page rendered in the first HTML (removed
   `app/produto/[key]/loading.tsx`): produto mobile 97→100 (all three runs
   100), desktop 100. FCP/LCP 1.2 s/1.8–2.8 s → 0.8 s/1.7 s. The loading file
   wrapped the page in Suspense, so the shell was the skeleton and the photo
   streamed in later. Opening a product from the results still shows the same
   skeleton: the card's `Link` hands the navigation to `CatalogNavigation`
   (`onNavigate`, then `router.push` in a transition) and the skeleton
   (`components/product-skeleton.tsx`, moved unchanged) renders while it is
   pending. Checked against the old build: the skeleton showed on 4/4 clicks
   before and after. Busca re-measured at 100/100/100 after a 99 run.
   Note: the first visit to a product photo still waits for the image
   optimizer to fetch it from VTEX (seen once as LCP 2.7 s, score 96); later
   visits are cached.
6. **Kept** accessible name for the install dialog's close button
   (`components/pwa-install-prompt.tsx`). Not a speed fix: with the product
   page ready sooner, the `@khmyznikov/pwa-install` dialog now opened during
   the desktop audit every time, and its icon-only close button (in the
   library's shadow DOM, no option to name it) took product desktop
   Accessibility from 100 to 95. The button gets `aria-label="Fechar"` once
   the element has rendered. Product desktop Accessibility back to 100; home
   desktop 91→96 and busca desktop 87→92, where the same button already
   failed at baseline. Performance unchanged.

## Summary

Final state: commit after 97f2faa (this entry). Every page is 100 on mobile
and desktop (`./lh.sh` median of 3), the design lock (6 screenshots) and the
interaction tests (9) pass, and no other category dropped.

| Page    | Mobile before → after | Desktop before → after |
| ------- | --------------------- | ---------------------- |
| home    | 88 → 100              | 100 → 100              |
| busca   | 82 → 100              | 100 → 100              |
| produto | 97 → 100              | 100 → 100              |

Other categories, full report (Accessibility / Best Practices / SEO):

| Page    | Mobile before | Mobile after | Desktop before | Desktop after |
| ------- | ------------- | ------------ | -------------- | ------------- |
| home    | 100/100/100   | 100/100/100  | 91/100/100     | 96/100/100    |
| busca   | 100/100/100   | 100/100/100  | 87/100/100     | 92/100/100    |
| produto | 100/100/91    | 100/100/91   | 100/100/91     | 100/100/100   |

Kept fixes: 2 (home count in the first HTML, +12 mobile), 3 (search results in
the first HTML, +17), 4 (histogram on demand, +1 and steadier TBT), 5 (product
page in the first HTML, +3), 6 (accessibility only). Reverted: 1
(`inlineCss`).

The common thread: each page's LCP element sat inside a Suspense boundary
(`<Suspense>` or `loading.tsx`), so it painted only after the streamed swap and
Lighthouse charged it with all the JavaScript that loaded first. The fix moves
the data before the first byte. Where those fallbacks showed during client
navigations (filters, sort, page size, opening a product), the same loading
UI now comes from a transition in `components/catalog-navigation.tsx`.

Masked in the design lock: nothing.

Open items, none blocking the goal:

- TTFB now includes the page's database query (home counts ~100 ms, search
  ~100–300 ms locally). When the database is slow, the page stays blank
  longer instead of showing the skeleton: one local busca run hit 1.8–4.4 s
  TTFB and scored 93–97, and the next was back to 100.
- First visit to a product photo waits for the image optimizer to fetch it
  from VTEX (seen once: LCP 2.7 s, score 96).
- The design lock shows live data; a scrape that changes prices or counts
  breaks it without a code change. Re-record the baseline after one.
- Pre-existing, not touched: desktop nav link contrast 4.34 on home, price
  chart `aria-hidden` with focusable content and unlabelled slider inputs on
  busca, `meta-description` on mobile produto, `npm run lint` crashing inside
  eslint-plugin-react under ESLint 10.
- Production numbers (PageSpeed, `strategy=mobile` and `desktop`) still to
  run after deploy.
