import type { ReactNode } from "react"
import { Sidebar, SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export function AppShell({
  header,
  sidebar,
  children,
}: {
  header: ReactNode
  sidebar?: ReactNode
  children: ReactNode
}) {
  return (
    <SidebarProvider
      className="flex flex-col [--header-height:calc(var(--spacing)*18)]"
    >
      {header}
      <div className="flex flex-1">
        {sidebar ? (
          <Sidebar
            className="sticky top-(--header-height) hidden h-[calc(100svh-var(--header-height))] shrink-0 overflow-y-auto border-r md:flex"
            collapsible="none"
          >
            {sidebar}
          </Sidebar>
        ) : null}
        <SidebarInset className="min-w-0">{children}</SidebarInset>
      </div>
    </SidebarProvider>
  )
}
