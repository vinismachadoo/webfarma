import {
  ArrowRightIcon,
  BadgeCheckIcon,
  ImageOffIcon,
  PackageSearchIcon,
  ScaleIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
} from "lucide-react"
import Image from "next/image"
import { Logo } from "@/components/logo"
import { PharmacyLogo } from "@/components/pharmacy-logo"
import { SearchForm } from "@/components/site-header"
import { buttonVariants } from "@/components/ui/button"
import { PHARMACIES, PHARMACY_LIST } from "@/lib/pharmacies"
import { cn } from "cn"

export const LANDING_LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#recursos", label: "Recursos" },
  { href: "#confianca", label: "Confiança" },
  { href: "#perguntas", label: "Perguntas" },
]

const rise =
  "animate-in fade-in slide-in-from-bottom-3 duration-700 fill-mode-both"

// Tailwind needs literal class names, so positions and delays are spelled out.
const CHIP_SLOTS = [
  {
    side: "l",
    x: 3,
    y: 6,
    pos: "left-[3%] top-[6%] delay-1100",
    draw: "delay-1100",
  },
  {
    side: "r",
    x: 97,
    y: 6,
    pos: "left-[97%] top-[6%] delay-1180",
    draw: "delay-1180",
  },
  {
    side: "l",
    x: 8.5,
    y: 30,
    pos: "left-[8.5%] top-[30%] delay-1260",
    draw: "delay-1260",
  },
  {
    side: "r",
    x: 91.5,
    y: 30,
    pos: "left-[91.5%] top-[30%] delay-1340",
    draw: "delay-1340",
  },
  {
    side: "l",
    x: 14,
    y: 54,
    pos: "left-[14%] top-[54%] delay-1420",
    draw: "delay-1420",
  },
  {
    side: "r",
    x: 86,
    y: 54,
    pos: "left-[86%] top-[54%] delay-1500",
    draw: "delay-1500",
  },
] as const

const BAR_HEIGHTS = [
  "h-[18%]",
  "h-[30%]",
  "h-[52%]",
  "h-[74%]",
  "h-full",
  "h-[82%]",
  "h-[60%]",
  "h-[44%]",
  "h-[30%]",
  "h-[22%]",
  "h-[14%]",
  "h-[10%]",
]

const SOURCES = PHARMACY_LIST.map((pharmacy, index) => ({
  slug: pharmacy.slug,
  ...CHIP_SLOTS[index % CHIP_SLOTS.length],
  order: Math.floor(index / 2),
}))

function Beams() {
  // Drawn in a 1000 x 600 box that stretches with the hero stage.
  return (
    <svg
      aria-hidden
      className="absolute inset-0 hidden size-full sm:block"
      preserveAspectRatio="none"
      viewBox="0 0 1000 600"
    >
      {SOURCES.map((source) => {
        const sx = source.x * 10
        const sy = source.y * 6 + 44
        const tx =
          source.side === "l"
            ? 300 + source.order * 40
            : 700 - source.order * 40
        const d = `M${sx},${sy} C${sx},${sy + 260} ${tx},430 ${tx},600`
        return (
          <g key={source.slug}>
            <path
              className={cn("beam", source.draw)}
              d={d}
              vectorEffect="non-scaling-stroke"
            />
            <path
              className={cn("beam-pulse", source.draw)}
              d={d}
              pathLength={1}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )
      })}
    </svg>
  )
}

function SectionHead({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="mx-auto mb-10 max-w-2xl space-y-3 px-2 text-center">
      <p className="font-mono text-xs tracking-widest text-primary uppercase">
        {eyebrow}
      </p>
      <h2 className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
        {title}
      </h2>
      {children ? (
        <p className="leading-relaxed text-muted-foreground">{children}</p>
      ) : null}
    </div>
  )
}

const card = "rounded-2xl bg-card p-5 ring-1 ring-foreground/10"

const FAQ = [
  {
    q: "O WebFarma vende os produtos?",
    a: "Não. Ele só compara. Ao clicar em “Comprar” você vai direto para a página do produto na farmácia, onde a compra é feita.",
  },
  {
    q: "De onde vêm os preços?",
    a: "Do catálogo público de cada farmácia. Cada oferta mostra a data da última atualização, e o preço pode mudar na loja a qualquer momento.",
  },
  {
    q: "Como vocês sabem que é o mesmo produto?",
    a: "Pelo código de barras (EAN) e, quando ele é diferente entre as redes, pelo registro no Ministério da Saúde. Produtos sem registro válido são comparados só pelo EAN.",
  },
  {
    q: "E se o produto estiver em falta?",
    a: "Ele aparece por último, em cinza, e o botão continua ativo para você conferir na página da farmácia.",
  },
]

export function Landing({
  numbers,
  brands,
}: {
  numbers: React.ReactNode
  brands: React.ReactNode
}) {
  return (
    <div className="overflow-x-clip text-balance">
      {/* Hero */}
      <section className="relative mx-auto w-full max-w-332" id="topo">
        <span
          aria-hidden
          className="absolute -top-0.75 left-[-3.5px] size-1.5 rounded-full border bg-background"
        />
        <span
          aria-hidden
          className="absolute -top-0.75 right-[-3.5px] size-1.5 rounded-full border bg-background"
        />

        <div className="relative min-h-0 pb-16 sm:min-h-152">
          <ul className="sr-only">
            {SOURCES.map((source) => (
              <li key={source.slug}>{PHARMACIES[source.slug].name}</li>
            ))}
          </ul>
          <Beams />
          {SOURCES.map((source) => (
            <span
              className={cn(
                "absolute hidden size-11 -translate-x-1/2 items-center justify-center overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10 sm:flex sm:size-14 sm:rounded-2xl",
                "animate-in duration-700 fill-mode-both zoom-in-90 fade-in",
                source.pos
              )}
              key={source.slug}
              title={PHARMACIES[source.slug].name}
            >
              <Image
                alt=""
                aria-hidden
                className="absolute inset-0 size-full scale-150 object-cover opacity-30 blur-md"
                height={PHARMACIES[source.slug].logoHeight}
                src={PHARMACIES[source.slug].logo}
                width={PHARMACIES[source.slug].logoWidth}
              />
              <Image
                alt=""
                className="relative size-full object-contain p-2 sm:p-2.5"
                height={PHARMACIES[source.slug].logoHeight}
                src={PHARMACIES[source.slug].logo}
                width={PHARMACIES[source.slug].logoWidth}
              />
            </span>
          ))}

          <div className="relative mx-auto flex max-w-4xl flex-col items-center px-6 pt-16 text-center sm:pt-24">
            <a
              className={cn(
                "mb-6 inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs font-medium shadow-sm ring-1 ring-foreground/10 transition-colors hover:bg-muted standalone:hidden",
                rise
              )}
              href="/guia-de-instalacao"
            >
              <SparklesIcon className="size-3.5 text-primary" />
              Veja como instalar o app
            </a>
            <h1
              className={cn(
                "text-[clamp(2rem,6vw,3.75rem)] leading-[0.98] font-bold tracking-[-0.055em] text-balance delay-350",
                rise
              )}
            >
              {/* The sr-only spaces keep the heading's text "Compare preços antes
                  de comprar" for crawlers and screen readers without moving
                  anything on screen. */}
              <span className="block">Compare preços</span>{" "}
              <span className="block">
                antes
                <span className="sr-only"> </span>
                <Logo className="mx-[0.14em] inline-flex size-[0.82em] -translate-y-[0.06em] rounded-[0.2em] align-middle shadow-lg" />
                de comprar
              </span>
            </h1>
            <p
              className={cn(
                "mt-4 max-w-xl text-base leading-relaxed text-muted-foreground delay-750 sm:text-lg",
                rise
              )}
            >
              Busque um remédio, fralda ou item de higiene. O WebFarma mostra o
              mesmo produto em todas as farmácias, com o menor preço.
            </p>

            <div className={cn("mt-6 w-full max-w-xl delay-900", rise)}>
              <SearchForm id="landing-search" large placeholder="Novalgina" />
            </div>
          </div>
        </div>
      </section>

      {numbers}

      {/* How it works */}
      <section className="scroll-mt-20 px-4 py-20 sm:px-6" id="como-funciona">
        <SectionHead
          eyebrow="Como funciona"
          title="Da busca ao menor preço em três passos."
        >
          Sem cadastro e sem instalar nada.
        </SectionHead>
        <ol className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
          {[
            {
              icon: SearchIcon,
              title: "Você busca",
              body: "Digite o nome, a marca ou o código de barras do produto.",
            },
            {
              icon: ScaleIcon,
              title: "A gente compara",
              body: "Reunimos o mesmo item de todas as redes e destacamos o menor preço.",
            },
            {
              icon: ArrowRightIcon,
              title: "Você compra na loja",
              body: "Um clique leva à página do produto na farmácia escolhida.",
            },
          ].map(({ icon: Icon, title, body }, index) => (
            <li className={card} key={title}>
              <span className="mb-4 flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-4" />
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  0{index + 1}
                </span>
              </span>
              <h3 className="leading-snug font-medium">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {body}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features bento */}
      <section className="scroll-mt-20 px-4 pb-20 sm:px-6" id="recursos">
        <SectionHead
          eyebrow="Recursos"
          title="Tudo para decidir sem abrir dez abas."
        />
        <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-6">
          <article className={cn(card, "md:col-span-3")}>
            <div aria-hidden className="mb-5 space-y-2">
              {[
                { slug: "pacheco" as const, price: "R$ 20,99", best: true },
                { slug: "venancio" as const, price: "R$ 20,99", best: true },
                {
                  slug: "pague-menos" as const,
                  price: "R$ 21,99",
                  best: false,
                },
              ].map((row) => (
                <div
                  className={cn(
                    "flex items-center gap-3 rounded-xl p-2 ring-1 ring-foreground/10",
                    row.best && "bg-muted"
                  )}
                  key={row.slug}
                >
                  <PharmacyLogo size="sm" slug={row.slug} />
                  <span className="flex-1 text-sm">
                    {PHARMACIES[row.slug].shortName}
                  </span>
                  <span
                    className={cn(
                      "text-sm font-semibold tabular-nums",
                      row.best && "text-primary"
                    )}
                  >
                    {row.price}
                  </span>
                </div>
              ))}
            </div>
            <h3 className="leading-snug font-medium">Preço em cada farmácia</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Todas as ofertas do mesmo produto lado a lado, com desconto e data
              da última atualização.
            </p>
          </article>

          <article className={cn(card, "md:col-span-3")}>
            <div aria-hidden className="mb-5 flex h-[8.5rem] items-end gap-1">
              {BAR_HEIGHTS.map((height, i) => (
                <span
                  className={cn(
                    "flex-1 rounded-t-sm bg-primary",
                    height,
                    i < 3 || i > 8 ? "opacity-30" : "opacity-90"
                  )}
                  key={i}
                />
              ))}
            </div>
            <h3 className="leading-snug font-medium">
              Filtro por faixa de preço
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Um histograma mostra onde os preços se concentram para você
              ajustar o orçamento.
            </p>
          </article>

          <article className={cn(card, "md:col-span-2")}>
            <span className="mb-5 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <SlidersHorizontalIcon className="size-5" />
            </span>
            <h3 className="leading-snug font-medium">Filtre e ordene</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Por farmácia, menor ou maior preço, nome ou número de redes.
            </p>
          </article>

          <article className={cn(card, "md:col-span-2")}>
            <span className="mb-5 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ImageOffIcon className="size-5" />
            </span>
            <h3 className="leading-snug font-medium">
              Falta de estoque sinalizada
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Indisponíveis vão para o fim da lista, mas o link da loja segue
              ativo.
            </p>
          </article>

          <article className={cn(card, "md:col-span-2")}>
            <span className="mb-5 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <PackageSearchIcon className="size-5" />
            </span>
            <h3 className="leading-snug font-medium">
              Mesmo produto, uma só página
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Unimos ofertas pelo EAN e pelo registro no Ministério da Saúde.
            </p>
          </article>
        </div>
      </section>

      {/* Brands */}
      <section className="scroll-mt-20 px-4 pb-20 sm:px-6" id="marcas">
        <SectionHead eyebrow="Marcas" title="Comece por uma marca.">
          As marcas com mais produtos comparados entre as farmácias.
        </SectionHead>
        {brands}
      </section>

      {/* Trust */}
      <section
        className="scroll-mt-20 border-y bg-card/50 px-4 py-20 sm:px-6"
        id="confianca"
      >
        <SectionHead
          eyebrow="Confiança"
          title="Transparente sobre o que mostra."
        />
        <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-3">
          {[
            {
              icon: BadgeCheckIcon,
              title: "Preço de origem",
              body: "Os valores vêm das próprias lojas, sem taxa ou ranking pago.",
            },
            {
              icon: ShieldCheckIcon,
              title: "Sem cadastro",
              body: "Não pedimos dados pessoais. A compra acontece na farmácia.",
            },
            {
              icon: PackageSearchIcon,
              title: "Data em cada oferta",
              body: "Você vê quando o preço foi atualizado pela última vez.",
            },
          ].map(({ icon: Icon, title, body }) => (
            <div className="px-2 text-center md:px-0 md:text-left" key={title}>
              <span className="mb-3 inline-flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
              </span>
              <h3 className="leading-snug font-medium">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section
        className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6"
        id="perguntas"
      >
        <SectionHead eyebrow="Perguntas" title="Antes de buscar." />
        <div className="divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
          {FAQ.map((item) => (
            <details className="group px-5 py-4" key={item.q}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden
                  className="text-lg leading-none text-muted-foreground transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Closing */}
      <section className="px-6 pb-20 text-center">
        <Logo className="mx-auto mb-5 size-10 rounded-md" />
        <h2 className="text-2xl leading-tight font-semibold tracking-tight sm:text-3xl">
          Sua primeira comparação está a uma busca de distância.
        </h2>
        <div className="mt-6 flex justify-center">
          <a className={buttonVariants({ size: "lg" })} href="#topo">
            Buscar um produto
            <ArrowRightIcon data-icon="inline-end" />
          </a>
        </div>
      </section>

      <footer className="border-t px-6 py-8 text-center text-xs leading-relaxed text-muted-foreground">
        <p>
          WebFarma compara preços publicados por Pague Menos, Venancio,
          Pacheco, São Paulo, Indiana e Drogasmil. Os preços podem mudar na
          loja; confira antes de comprar.
        </p>
      </footer>
    </div>
  )
}
