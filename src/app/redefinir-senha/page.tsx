import type { Metadata } from "next";
import { RedefinirSenha } from "@/components/conta/redefinir-senha";
import { SiteHeader } from "@/components/layout/site-header";
import { PageTransition } from "@/components/motion/page-transition";
import { ToastProvider } from "@/components/ui/toast";
import { MolduraConta } from "@/components/conta/moldura-conta";

/*
  /redefinir-senha#token=… — o link "Criar uma senha nova" do e-mail. O token
  mora no hash (não vai pro servidor nem pros logs); quem lê é o
  <RedefinirSenha /> (cliente). Fora de /plano: monta o próprio ToastProvider.
  noindex, e sem referrer: nada desta página vaza pra outro site.
*/

export const metadata: Metadata = {
  title: "Criar uma senha nova",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function RedefinirSenhaPage() {
  return (
    <ToastProvider>
      <SiteHeader />
      <PageTransition>
        <main className="flex-1 py-12 sm:py-20">
          <MolduraConta>
            <RedefinirSenha />
          </MolduraConta>
        </main>
      </PageTransition>
    </ToastProvider>
  );
}
