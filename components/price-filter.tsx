"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { MinusIcon, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import type { PriceBin } from "@/lib/catalog/refine"

// recharts draws only on the client anyway (the chart needs its measured
// width), so load it once the chart is on screen. On mobile the sidebar copy of
// this filter is hidden, and recharts then waits for the filter drawer.
const PriceHistogram = dynamic(
  () => import("@/components/price-histogram").then((mod) => mod.PriceHistogram),
  { ssr: false }
)

function HistogramSlot(props: React.ComponentProps<typeof PriceHistogram>) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) {
        setVisible(true)
        observer.disconnect()
      }
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="h-20 w-full" ref={ref}>
      {visible ? <PriceHistogram {...props} /> : null}
    </div>
  )
}

export function PriceFilter({
  bins,
  bounds,
  value,
  onCommit,
}: {
  bins: PriceBin[]
  bounds: { min: number; max: number }
  value: [number, number]
  onCommit: (range: [number, number]) => void
}) {
  const [range, setRange] = useState<[number, number]>(value)
  const step = Math.max(1, Math.round((bounds.max - bounds.min) / 50))

  function clamp(next: [number, number]): [number, number] {
    const min = Math.min(Math.max(next[0], bounds.min), bounds.max - 1)
    const max = Math.max(Math.min(next[1], bounds.max), min + 1)
    return [min, max]
  }

  function commit(next: [number, number]) {
    const clamped = clamp(next)
    setRange(clamped)
    onCommit(clamped)
  }

  const inRange = (bin: PriceBin) => bin.end > range[0] && bin.start < range[1]
  const found = bins.filter(inRange).reduce((sum, bin) => sum + bin.amount, 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label className="text-xs">Faixa de preço</Label>
        {bins.length > 0 ? (
          <HistogramSlot bins={bins} inRange={inRange} />
        ) : null}
        <Slider
          aria-label="Faixa de preço"
          max={bounds.max}
          min={bounds.min}
          minStepsBetweenValues={1}
          onValueChange={(next) => {
            if (Array.isArray(next) && next.length >= 2) {
              setRange([next[0], next[1]])
            }
          }}
          onValueCommitted={(next) => {
            if (Array.isArray(next) && next.length >= 2) {
              commit([next[0], next[1]])
            }
          }}
          step={1}
          value={range}
        />
      </div>

      <div className="flex flex-col gap-2">
        <PriceInput
          label="Mín: R$"
          onChange={(next) => setRange([next, range[1]])}
          onCommit={() => commit(range)}
          onStep={(delta) => commit([range[0] + delta * step, range[1]])}
          value={range[0]}
        />
        <PriceInput
          label="Máx: R$"
          onChange={(next) => setRange([range[0], next])}
          onCommit={() => commit(range)}
          onStep={(delta) => commit([range[0], range[1] + delta * step])}
          value={range[1]}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Produtos nesta faixa: <span className="font-bold text-foreground">{found}</span>
      </p>
    </div>
  )
}

function PriceInput({
  label,
  value,
  onChange,
  onCommit,
  onStep,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  onCommit: () => void
  onStep: (delta: 1 | -1) => void
}) {
  return (
    <ButtonGroup className="w-full">
      <InputGroup>
        <InputGroupInput
          aria-label={label}
          inputMode="numeric"
          onBlur={onCommit}
          onChange={(event) => onChange(Number(event.target.value) || 0)}
          onKeyDown={(event) => {
            if (event.key === "Enter") onCommit()
          }}
          value={value}
        />
        <InputGroupAddon>
          <span>{label}</span>
        </InputGroupAddon>
      </InputGroup>
      <Button
        aria-label={`Diminuir ${label}`}
        onClick={() => onStep(-1)}
        size="icon"
        variant="outline"
      >
        <MinusIcon />
      </Button>
      <Button
        aria-label={`Aumentar ${label}`}
        onClick={() => onStep(1)}
        size="icon"
        variant="outline"
      >
        <PlusIcon />
      </Button>
    </ButtonGroup>
  )
}
