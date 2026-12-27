import { refreshCatalogViews } from "@/lib/db/catalog"

async function main() {
  await refreshCatalogViews()
  console.log("páginas de marca e princípio ativo atualizadas")
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
