import { scrapePagueMenos } from "@/lib/scrapers/pague-menos"

function arg(name: string) {
  const index = process.argv.indexOf(name)
  if (index === -1) return undefined
  return process.argv[index + 1]
}

function hasFlag(name: string) {
  return process.argv.includes(name)
}

async function main() {
  const query = arg("--query")
  const category = arg("--category")
  const maxProducts = arg("--max-products")
  const full = hasFlag("--full")

  const result = await scrapePagueMenos({
    query,
    category,
    full,
    maxProducts: maxProducts ? Number(maxProducts) : undefined,
    onProgress({ path, page, total, upserted }) {
      console.log(
        `[pague-menos] ${path} página ${page} · ${upserted}/${total} salvos`
      )
    },
  })

  console.log(
    `[pague-menos] concluído: ${result.upserted} ofertas em ${result.scrapedAt}`
  )
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
