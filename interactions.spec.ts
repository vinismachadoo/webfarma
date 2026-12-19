import { test, expect, type Page } from "@playwright/test"
test.use({ baseURL: process.env.URL })

// The searching state can last a few frames only, so record every change to
// the results area instead of polling for it.
async function recordStates(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = []
    ;(window as unknown as { __states: string[] }).__states = seen
    new MutationObserver(() => {
      const tag = document.body.innerText.includes("Buscando resultados")
        ? "searching"
        : "results"
      if (seen[seen.length - 1] !== tag) seen.push(tag)
    }).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  })
}
async function expectSearchingThenResults(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { __states: string[] }).__states.join(">")
      )
    )
    .toMatch(/searching>results$/)
}

test("home search form opens the results", async ({ page }) => {
  await page.goto("/")
  await page.locator("#landing-search").fill("Novalgina")
  await page.locator("#landing-search").press("Enter")
  await expect(page).toHaveURL(/\?q=Novalgina/)
  await expect(page.getByText(/Resultados para “Novalgina”/)).toBeVisible()
})

test("pharmacy filter shows the searching state, then filtered results", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/?q=Novalgina")
  const sidebar = page
    .locator("[data-sidebar='sidebar'], [data-slot='sidebar']")
    .first()
  await recordStates(page)
  await sidebar.getByRole("checkbox").first().click()
  await expect(page).toHaveURL(/rede=/)
  await expectSearchingThenResults(page)
  await expect(page.getByText(/Resultados para “Novalgina”/)).toBeVisible()
})

test("sort order shows the searching state, then sorted results", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/?q=Novalgina")
  await recordStates(page)
  await page.getByRole("radio").nth(1).click()
  await expect(page).toHaveURL(/ordem=/)
  await expectSearchingThenResults(page)
})

test("page size select shows the searching state", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/?q=Novalgina")
  await recordStates(page)
  await page.getByLabel("Produtos por página").click()
  await page.getByRole("option").last().click()
  await expect(page).toHaveURL(/limite=/)
  await expectSearchingThenResults(page)
})

test("view toggle and pagination", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/?q=Novalgina")
  await page.getByTitle("Grade").click()
  await expect(page).toHaveURL(/visao=grade/)
  await page
    .getByRole("link", { name: /próxima|2/i })
    .last()
    .click()
  await expect(page).toHaveURL(/pagina=2/)
})

test("mobile filter drawer opens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/?q=Novalgina")
  await page.getByRole("button", { name: "Filtros" }).click()
  await expect(
    page.getByRole("button", { name: "Ver resultados" })
  ).toBeVisible()
  // The price histogram loads once the drawer shows it.
  await expect(
    page.getByRole("dialog").locator(".recharts-bar-rectangle").first()
  ).toBeVisible()
})

test("desktop sidebar shows the price histogram", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/?q=Novalgina")
  await expect(page.locator(".recharts-bar-rectangle").first()).toBeVisible()
})

test("product page buy link and gallery", async ({ page }) => {
  await page.goto("/produto/07891058015787")
  const buy = page.locator("a[data-ml-goal='store_click']").first()
  await expect(buy).toHaveAttribute("target", "_blank")
  const thumbs = page.getByRole("button", { name: /^Foto \d+ de/ })
  if ((await thumbs.count()) > 1) {
    await thumbs.nth(1).click()
    await expect(thumbs.nth(1)).toHaveAttribute("aria-pressed", "true")
  }
})

test("opening a product from the results shows the product skeleton", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/?q=Novalgina")
  await page.evaluate(() => {
    const seen: string[] = []
    ;(window as unknown as { __states: string[] }).__states = seen
    new MutationObserver(() => {
      const text = document.body.innerText
      const tag = text.includes("Buscando preços")
        ? "skeleton"
        : text.includes("Detalhes do produto")
          ? "product"
          : "results"
      if (seen[seen.length - 1] !== tag) seen.push(tag)
    }).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })
  })
  await page.locator("a[href^='/produto/']").first().click()
  await expect(page).toHaveURL(/\/produto\//)
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { __states: string[] }).__states.join(">")
      )
    )
    .toMatch(/skeleton>product$/)
})

test.describe("install dialog", () => {
  // iOS is the one platform whose dialog needs no browser install event.
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  })

  test("opens only on the install guide, even after a dismiss", async ({
    page,
  }) => {
    // The library also needs more than two touch points to call it an iPhone.
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 })
    )
    const close = page.locator("pwa-install button.close")

    await page.goto("/")
    await expect(page.locator("pwa-install")).toHaveCount(0)

    await page.getByRole("link", { name: "Veja como instalar o app" }).click()
    await expect(page).toHaveURL(/guia-de-instalacao/)
    await expect(close).toBeVisible()
    await expect(close).toHaveAttribute("aria-label", "Fechar")

    // The iOS sheet closes by fading out, which toBeHidden() does not catch.
    const dialog = page.locator("pwa-install .install-dialog")
    await expect(dialog).toHaveCSS("opacity", "1")
    await close.click()
    await expect(dialog).toHaveCSS("opacity", "0")
    await page.reload()
    await expect(dialog).toHaveCSS("opacity", "1")
  })
})
