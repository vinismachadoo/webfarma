"use client"

import { Bar, BarChart, Cell, XAxis, YAxis } from "recharts"
import { ChartContainer, type ChartConfig } from "@/components/ui/chart"
import type { PriceBin } from "@/lib/catalog/refine"
import { cn } from "cn"

const chartConfig = {
  amount: { label: "Produtos", color: "var(--primary)" },
} satisfies ChartConfig

export function PriceHistogram({
  bins,
  inRange,
}: {
  bins: PriceBin[]
  inRange: (bin: PriceBin) => boolean
}) {
  return (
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
  )
}
