import { ArrowRight, Gauge, Percent, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageTransition } from "@/components/motion/page-transition";
import { staggerStyle } from "@/components/motion/stagger";

/*
  /calculadoras — a porta das calculadoras abertas (sem conta, nada salvo). É
  pra cá que o "Calculadoras" do cabeçalho leva: uma entrada por calculadora
  não cabe na linha em 768px. No menu do celular e no rodapé, cada uma tem o
  link direto.
*/

export const metadata: Metadata = {
  title: "Calculadoras",
  description:
    "Calculadoras grátis e sem cadastro: juros compostos e análise de ações com nota de 0 a 100. Nada é salvo.",
  alternates: { canonical: "/calculadoras" },
};

const CALCULADORAS: readonly { href: string; nome: string; frase: string; icone: LucideIcon }[] = [
  {
    href: "/calculadoras/juros-compostos",
    nome: "Juros compostos",
    frase: "Quanto o seu dinheiro vira com o tempo, guardando um pouco todo mês.",
    icone: Percent,
  },
  {
    href: "/calculadoras/analise-de-acoes",
    nome: "Análise de ações",
    frase: "Uma nota de 0 a 100 pra uma ação do Brasil ou dos EUA, com o preço, o P/L, o ROE, a dívida e o DY.",
    icone: Gauge,
  },
];

export default function CalculadorasPage() {
  return (
    <>
      <SiteHeader />
      <PageTransition>
        <main className="flex-1 py-10 sm:py-16">
          <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 sm:gap-12 sm:px-6">
            <header className="grid max-w-2xl gap-3">
              <h1
                className="rise-in-blur text-4xl font-extrabold tracking-tight text-balance sm:text-5xl"
                style={staggerStyle(0)}
              >
                Calculadoras
              </h1>
              <p className="rise-in-blur text-lg text-pretty text-ink-2" style={staggerStyle(1)}>
                Abertas, grátis e sem cadastro. Mude os números à vontade: nada aqui é salvo.
              </p>
            </header>

            <ul className="grid gap-4 sm:grid-cols-2">
              {CALCULADORAS.map((c, i) => {
                const Icone = c.icone;
                return (
                  <li key={c.href} className="rise-in-blur" style={staggerStyle(i + 2)}>
                    <Link
                      href={c.href}
                      transitionTypes={["nav-forward"]}
                      className="group/card press grid h-full gap-3 rounded-2xl border bg-card p-6 shadow-(--elev-card) outline-none transition-[box-shadow,border-color] duration-(--duration-base) ease-out-expo hover:border-border-strong hover:shadow-(--elev-card-hover) focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
                    >
                      <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                        <Icone aria-hidden="true" className="size-5" />
                      </span>
                      <span className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
                        {c.nome}
                        <ArrowRight
                          aria-hidden="true"
                          className="size-4 text-ink-2 transition-[translate] duration-(--duration-base) ease-out-expo group-hover/card:translate-x-1 motion-reduce:transition-none"
                        />
                      </span>
                      <span className="text-pretty text-ink-2">{c.frase}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </main>
        <SiteFooter />
      </PageTransition>
    </>
  );
}
