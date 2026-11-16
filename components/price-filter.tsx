"use client"

import { useState } from "react"
import { MinusIcon, PlusIcon } from "lucide-react"
import { Bar, BarChart, Cell, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import type { PriceBin } from "@/lib/catalog/refine"
import { cn } from "@/lib/utils"

const chartConfig = {
  amount: { label: "Produtos", color: "var(--primary)" },
} satisfies ChartConfig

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
          <ChartContainer
            aria-hidden
            className="aspect-auto h-20 w-full"
            config={chartConfig}
          >
            <BarChart data={bins} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
              <XAxis dataKey="start" hide />
              <YAxis dataKey="amount" hide />
              <Bar dataKey="amount" fill="var(--color-amount)" radius={2}>
                {bins.map((bin) => (
                  <Cell
                    className={cn(inRange(bin) ? "opacity-100" : "opacity-15")}
                    key={bin.start}
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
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
