import type { Metadata } from "next";
import { Investimentos } from "@/components/investimentos/investimentos";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageTransition } from "@/components/motion/page-transition";
import { ToastProvider } from "@/components/ui/toast";

/*
  /investimentos — a carteira de investimentos, só com conta. A sessão mora no
  navegador, então quem decide o que mostrar é o <Investimentos /> (cliente):
  entrar, o estado vazio ou a dashboard. noindex (é dado de uma pessoa) e com
  o próprio ToastProvider, como as telas de conta.
*/

export const metadata: Metadata = {
  title: "Seus investimentos",
  robots: { index: false, follow: false },
};

export default function InvestimentosPage() {
  return (
    <ToastProvider>
      <SiteHeader />
      <PageTransition>
        <main className="flex-1 py-10 sm:py-14">
          <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
            <Investimentos />
          </div>
        </main>
        <SiteFooter />
      </PageTransition>
    </ToastProvider>
  );
}
