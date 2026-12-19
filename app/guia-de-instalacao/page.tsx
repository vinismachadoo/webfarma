import type { Metadata } from "next"
import { Plus, SquareArrowRightExit, SquarePlus } from "lucide-react"
import { AppShell } from "@/components/app-shell"
import { PwaInstallPrompt } from "@/components/pwa-install-prompt"
import { SiteHeader } from "@/components/site-header"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Kbd } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"

export const metadata: Metadata = {
  title: "Guia de instalação",
  description: "Veja como instalar o app do WebFarma no iOS e no Android",
}

export default function InstallGuidePage() {
  return (
    <AppShell header={<SiteHeader />}>
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md" size="sm">
          <CardHeader>
            <CardTitle>Guia de instalação do app</CardTitle>
            <CardDescription>
              Veja como instalar o WebFarma no seu celular iOS ou Android
            </CardDescription>
          </CardHeader>

          <Separator />
          <CardContent className="space-y-4">
            <section className="flex flex-col gap-2">
              <CardTitle>iOS</CardTitle>
              <p>No Safari, siga os passos abaixo:</p>
              <ol className="ml-4 list-inside list-decimal space-y-2">
                <li>
                  Toque no menu <Kbd>...</Kbd> no canto inferior direito
                </li>
                <li>
                  Vá para a opção{" "}
                  <Kbd>
                    <SquareArrowRightExit className="-rotate-90" />
                    Compartilhar
                  </Kbd>
                </li>
                <li>
                  Em seguida em{" "}
                  <Kbd>
                    <SquarePlus /> Adicionar à tela de início
                  </Kbd>
                </li>
                <li>
                  Finalmente em <Kbd>Adicionar</Kbd>
                </li>
              </ol>
            </section>

            <section className="flex flex-col gap-2">
              <CardTitle>Android</CardTitle>
              <p>No Chrome, siga os passos abaixo:</p>
              <ol className="ml-4 list-inside list-decimal space-y-2">
                <li>
                  Toque no menu <Kbd>...</Kbd> no canto superior direito
                </li>
                <li>
                  Em seguida em{" "}
                  <Kbd>
                    <Plus /> Adicionar à tela inicial
                  </Kbd>
                </li>
                <li>
                  Finalmente em <Kbd>Instalar</Kbd>
                </li>
              </ol>
            </section>
          </CardContent>
        </Card>
      </div>
      <PwaInstallPrompt />
    </AppShell>
  )
}
