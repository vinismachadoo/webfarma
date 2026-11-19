import { refreshVtexProduct } from "@/lib/scrapers/scrape-vtex"
import { resolveStores } from "@/lib/scrapers/stores"

type RefreshBody = {
  pharmacy?: string
  productId?: string
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as RefreshBody | null

  if (!body?.pharmacy || !body?.productId) {
    return Response.json(
      { error: "pharmacy e productId são obrigatórios" },
      { status: 400 }
    )
  }

  let store
  try {
    ;[store] = resolveStores(body.pharmacy)
  } catch {
    return Response.json({ error: "Farmácia desconhecida" }, { status: 400 })
  }

  try {
    const offers = await refreshVtexProduct(store, body.productId)
    return Response.json({ offers })
  } catch (error) {
    console.error(`[refresh] ${body.pharmacy}:${body.productId}`, error)
    return Response.json({ error: "Falha ao atualizar preço" }, { status: 502 })
  }
}
