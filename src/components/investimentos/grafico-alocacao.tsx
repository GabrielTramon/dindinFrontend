"use client";

import { useState } from "react";
import { staggerStyle } from "@/components/motion/stagger";
import { Segmented } from "@/components/ui/segmented";
import {
  classeDoCatalogo,
  maioresPosicoes,
  porcentagensInteiras,
  tituloDoInvestimento,
  type ResumoCarteira,
} from "@/domain";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SeloClasse } from "./icone-classe";

/*
  Onde está o dinheiro: uma barra por parte, da maior pra menor, todas na
  mesma cor (as partes são nomes, não uma escala — pintar cada uma de um jeito
  gastaria a cor repetindo o que o comprimento já diz). Barras numa base só
  comparam melhor do que fatias de rosca (skill de dataviz). O comprimento é a
  fatia do patrimônio inteiro (100% = a linha toda), e o valor e a % ficam
  escritos em cada linha: nada depende de passar o mouse.

  "Por tipo" leva à seção do tipo na lista; "Por investimento" abre o investimento.
*/

type Visao = "tipo" | "investimento";

const OPCOES = [
  { value: "tipo", label: "Por tipo" },
  { value: "investimento", label: "Por investimento" },
] as const;

/** quantos investimentos aparecem antes do "Outros" */
const MAIORES = 6;

interface Linha {
  chave: string;
  nome: string;
  detalhe: string;
  valor: number;
  fracao: number;
  pct: number;
  classe?: Parameters<typeof SeloClasse>[0]["classe"];
  acao?: () => void;
  href?: string;
}

export function GraficoAlocacao({ resumo, onAbrir }: { resumo: ResumoCarteira; onAbrir: (id: string) => void }) {
  const [visao, setVisao] = useState<Visao>("tipo");
  const total = resumo.patrimonio;

  let linhas: Linha[];
  if (visao === "tipo") {
    const pcts = porcentagensInteiras(resumo.porClasse.map((f) => f.valor));
    linhas = resumo.porClasse.map((f, i) => ({
      chave: f.classe,
      nome: classeDoCatalogo(f.classe).nome,
      detalhe: f.investimentos === 1 ? "1 investimento" : `${f.investimentos} investimentos`,
      valor: f.valor,
      fracao: f.fracao,
      pct: pcts[i]!,
      classe: f.classe,
      href: `#classe-${f.classe}`,
    }));
  } else {
    const { maiores, resto } = maioresPosicoes(resumo.avaliacoes, MAIORES);
    const valores = [...maiores.map((a) => a.valor), ...(resto.investimentos > 0 ? [resto.valor] : [])];
    const pcts = porcentagensInteiras(valores);
    linhas = maiores.map((a, i) => ({
      chave: a.investimento.id,
      nome: tituloDoInvestimento(a.investimento),
      detalhe: classeDoCatalogo(a.investimento.classe).singular,
      valor: a.valor,
      fracao: total > 0 ? a.valor / total : 0,
      pct: pcts[i]!,
      classe: a.investimento.classe,
      acao: () => onAbrir(a.investimento.id),
    }));
    if (resto.investimentos > 0) {
      linhas.push({
        chave: "outros",
        nome: "Outros",
        detalhe: `${resto.investimentos} investimentos menores`,
        valor: resto.valor,
        fracao: total > 0 ? resto.valor / total : 0,
        pct: pcts[pcts.length - 1]!,
      });
    }
  }

  return (
    <div className="grid min-w-0 gap-4">
      <Segmented name="alocacao" label="Ver a divisão" options={OPCOES} value={visao} onChange={setVisao} size="sm" className="justify-self-start" />
      <ul className="grid gap-1" aria-label={visao === "tipo" ? "Divisão por tipo de investimento" : "Divisão por investimento"}>
        {linhas.map((l, i) => {
          const conteudo = (
            <>
              <span className="flex min-w-0 items-center gap-3">
                {l.classe ? (
                  <SeloClasse classe={l.classe} className="size-9 rounded-lg" />
                ) : (
                  <span aria-hidden="true" className="size-9 shrink-0 rounded-lg bg-muted" />
                )}
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-bold">{l.nome}</span>
                  <span className="truncate text-xs text-muted-foreground">{l.detalhe}</span>
                </span>
                <span className="grid shrink-0 justify-items-end">
                  <span className="font-extrabold tnum">{l.pct}%</span>
                  <span className="text-xs text-muted-foreground tnum">{formatBRL(l.valor)}</span>
                </span>
              </span>
              <span aria-hidden="true" className="mt-2 block h-2 overflow-hidden rounded-full bg-accent">
                <span
                  className="grow-in-w block h-full rounded-r-[4px] bg-chart-1"
                  style={{ width: `${Math.max(0.5, l.fracao * 100)}%`, ...staggerStyle(i) }}
                />
              </span>
            </>
          );
          const classes =
            "press block w-full rounded-xl px-2 py-2.5 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";
          return (
            <li key={l.chave} className="enter-up" style={staggerStyle(i)}>
              {l.acao ? (
                <button type="button" onClick={l.acao} className={classes}>
                  {conteudo}
                </button>
              ) : l.href ? (
                <a href={l.href} className={classes}>
                  {conteudo}
                </a>
              ) : (
                <div className={cn(classes, "hover:bg-transparent")}>{conteudo}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
