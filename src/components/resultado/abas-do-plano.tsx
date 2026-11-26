"use client";

import { Tabs } from "@base-ui/react/tabs";
import { ChartPie, ListChecks, Sprout } from "lucide-react";
import type { ReactNode } from "react";

/*
  O que a pessoa faz COM o plano, uma coisa de cada vez: dividir o que sobra
  em potes, simular quanto vira mantendo, e ler os detalhes. Antes era tudo
  empilhado (a tela passava de 4.000px no celular); agora só a aba aberta
  ocupa a tela, e nada sumiu do produto.

  Base UI Tabs: setas trocam de aba, a pílula de fundo desliza até a aba
  escolhida e o painel novo entra do lado dela (painel-aba, em globals.css).
  Os painéis ficam montados (keepMounted): o que ela digitou no simulador e
  as gavetas dos potes não se perdem ao trocar de aba.
*/

export type AbaDoPlano = "dividir" | "simular" | "detalhes";

const ABAS = [
  { valor: "dividir", rotulo: "Dividir", Icone: ChartPie },
  { valor: "simular", rotulo: "Simular", Icone: Sprout },
  { valor: "detalhes", rotulo: "Detalhes", Icone: ListChecks },
] as const;

interface AbasDoPlanoProps {
  aba: AbaDoPlano;
  onAba: (aba: AbaDoPlano) => void;
  paineis: Record<AbaDoPlano, ReactNode>;
}

export function AbasDoPlano({ aba, onAba, paineis }: AbasDoPlanoProps) {
  return (
    <Tabs.Root value={aba} onValueChange={(v) => onAba(v as AbaDoPlano)} className="min-w-0">
      <Tabs.List
        aria-label="O que fazer com o plano"
        className="relative isolate grid grid-cols-3 rounded-full bg-muted/80 p-1 ring-1 ring-border/60"
      >
        {ABAS.map(({ valor, rotulo, Icone }) => (
          <Tabs.Tab
            key={valor}
            value={valor}
            className="press group/aba flex h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-full px-2 text-sm font-bold text-ink-2 outline-none select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-muted data-active:text-foreground"
          >
            <Icone
              aria-hidden="true"
              className="size-4 shrink-0 transition-[color,scale] duration-(--duration-enter) ease-spring group-data-active/aba:scale-110 group-data-active/aba:text-primary motion-reduce:transition-none"
            />
            <span className="truncate">{rotulo}</span>
          </Tabs.Tab>
        ))}
        <Tabs.Indicator className="absolute top-1 left-0 -z-10 h-11 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-card shadow-card ring-1 ring-border/70 transition-[translate,width] duration-(--duration-enter) ease-out-expo motion-reduce:transition-none dark:bg-secondary" />
      </Tabs.List>

      {/* -mx/px: o painel que entra desliza de lado sem rolagem lateral, e o anel de foco das bordas não é cortado */}
      <div className="-mx-3 mt-6 grid overflow-x-clip px-3">
        {ABAS.map(({ valor }) => (
          <Tabs.Panel
            key={valor}
            value={valor}
            keepMounted
            className="painel-aba rounded-2xl focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          >
            {paineis[valor]}
          </Tabs.Panel>
        ))}
      </div>
    </Tabs.Root>
  );
}
