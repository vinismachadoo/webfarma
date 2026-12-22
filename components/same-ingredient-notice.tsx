import { InfoIcon } from "lucide-react"

/**
 * Shown on ingredient pages and next to products with the same ingredient:
 * the page compares prices, and must not read as advice to switch medicines.
 */
export function SameIngredientNotice() {
  return (
    <p className="flex max-w-3xl gap-2 text-sm leading-relaxed text-muted-foreground">
      <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        Produtos com o mesmo princípio ativo podem ter dose, forma e indicação
        diferentes. Antes de trocar um medicamento, fale com o médico ou o
        farmacêutico. O princípio ativo vem do cadastro de cada farmácia.
      </span>
    </p>
  )
}
