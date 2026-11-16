"use client"

import { FunnelIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

export function MobileFilters({ children }: { children: React.ReactNode }) {
  return (
    <Drawer showSwipeHandle>
      <DrawerTrigger
        render={
          <Button
            aria-label="Filtros"
            className="md:hidden"
            size="icon"
            title="Filtros"
            variant="outline"
          />
        }
      >
        <FunnelIcon />
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle className="sr-only">Filtros</DrawerTitle>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {children}
        </div>
        <DrawerFooter className="pt-2">
          <DrawerClose render={<Button />}>Ver resultados</DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
