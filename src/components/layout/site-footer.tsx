import Link from "next/link";
import { Logo } from "@/components/brand/logo";

/*
  Rodapé. Carrega o disclaimer que precisa estar em toda página com conteúdo
  financeiro — não é enfeite, é o limite regulatório do produto. E os caminhos
  pras ferramentas abertas (o plano e a calculadora), à vista no fim de toda
  página (no celular, o cabeçalho guarda os links dentro do menu).

  Um fio em degradê no topo (some nas pontas) separa o rodapé sem pesar; o
  "© ano" fica numa faixa própria embaixo.
*/

const LINK =
  "inline-flex min-h-11 items-center rounded-full px-2 font-bold text-ink-2 underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function SiteFooter() {
  const ano = new Date().getFullYear();

  return (
    <footer className="mt-auto">
      <div aria-hidden="true" className="h-px bg-linear-to-r from-transparent via-border-strong to-transparent" />
      <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] md:gap-12">
        <div className="grid content-start gap-2">
          <Logo markClassName="size-6" wordClassName="text-lg" />
          <p className="text-sm text-ink-2">Seu salário, com um plano.</p>
          <nav aria-label="Ferramentas" className="-ml-2 flex flex-wrap gap-x-1 text-sm">
            <Link href="/plano" className={LINK}>
              Montar meu plano
            </Link>
            <Link href="/calculadoras/juros-compostos" className={LINK}>
              Calculadora de juros compostos
            </Link>
            <Link href="/calculadoras/analise-de-acoes" className={LINK}>
              Análise de ações
            </Link>
          </nav>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Conteúdo educacional sobre organização financeira. O dindin não recomenda produtos,
          bancos, corretoras ou investimentos específicos e não substitui um profissional. Seu
          plano fica só no seu navegador. A conta, se você criar, guarda o seu e-mail, a senha
          protegida (nunca em texto) e os investimentos que você registrar.
        </p>
      </div>
      <div className="border-t border-border/60">
        <p className="mx-auto w-full max-w-5xl px-4 py-4 text-xs text-muted-foreground tnum sm:px-6">© {ano} dindin</p>
      </div>
    </footer>
  );
}
