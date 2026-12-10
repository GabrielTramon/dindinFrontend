import type { Metadata } from "next";
import { AlertaDeAcoes } from "@/components/conta/alerta-de-acoes";
import { MolduraConta } from "@/components/conta/moldura-conta";
import { SiteHeader } from "@/components/layout/site-header";
import { PageTransition } from "@/components/motion/page-transition";
import { ToastProvider } from "@/components/ui/toast";

/*
  /conta/alertas — o alerta de ações: a faixa de nota e as ações que estão
  nela na última varredura. É o link do e-mail do alerta. A sessão mora no
  navegador, então quem decide o que mostrar é o <AlertaDeAcoes /> (cliente).
  noindex, com o próprio ToastProvider, como /conta.
*/

export const metadata: Metadata = {
  title: "Alerta de ações",
  robots: { index: false, follow: false },
};

export default function AlertaDeAcoesPage() {
  return (
    <ToastProvider>
      <SiteHeader />
      <PageTransition>
        <main className="flex-1 py-12 sm:py-20">
          <MolduraConta>
            <AlertaDeAcoes />
          </MolduraConta>
        </main>
      </PageTransition>
    </ToastProvider>
  );
}
