"use client";

import type { CSSProperties } from "react";
import { IconeCategoria } from "@/components/categorias/icone-categoria";
import { CountUp } from "@/components/motion/count-up";
import { CheckDraw } from "@/components/ui/drawn-icon";
import type { CartaoMeta, Marco } from "@/domain";
import { formatBRL, formatMeses } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BarraProgresso } from "./barra-progresso";

/*
  "Seu caminho", dentro do cartão da resposta: o "por quanto tempo" do plano
  inteiro, passo a passo. Junta o que antes eram três lugares que diziam o
  mesmo prazo da meta (as duas linhas de tempo do topo, a lista "Seu caminho"
  e o cartão "Sua meta").

  Cada passo diz DO QUE é o prazo, colado nele ("Cartão quitado em 3 meses",
  "Viagem em 2 anos e 3 meses"): número de tempo sem nome ao lado vira o prazo
  da meta na cabeça de quem lê. Os prazos contam a partir de agora, como os
  marcos (`caminhoDoPlano`) — a MESMA projeção da meta da tela toda.

  Desenho: o passo de agora tem o ponto cheio (com um pulso lento), os
  próximos o contorno, os feitos um check. O passo da meta leva o ícone dela e
  a barra do quanto já tem. O fio entre os pontos se desenha de cima pra baixo
  (cheio no que já foi, tracejado no que vem). Os meses contam do valor de
  antes pro novo quando a pessoa troca o ritmo.
*/

/**
 * Estável (nível de módulo): o CountUp tem `format` nas dependências. Nunca
 * menos de 1: a contagem começa do 0, e `formatMeses(0)` é "agora" — o passo
 * piscava "Cartão quitado em agora" no primeiro quadro. Prazo 0 de verdade
 * nem chega aqui (vira "este mês").
 */
const formatarPrazo = (n: number) => formatMeses(Math.max(1, n));

/** o marco que fecha a meta (sozinho ou fundido com outro do mesmo mês: "reserva+meta") */
export const ehMarcoDaMeta = (m: Marco) => m.id.split("+").includes("meta");

/** o fio que sai deste passo até o próximo */
function fio(marco: Marco): CSSProperties {
  if (marco.estado === "feito") return { "--fio": "var(--primary)" } as CSSProperties;
  if (marco.estado === "atual")
    return {
      "--fio":
        "linear-gradient(to bottom, var(--primary), transparent 75%), repeating-linear-gradient(to bottom, var(--border-strong) 0 3px, transparent 3px 7px)",
    } as CSSProperties;
  return {};
}

interface JornadaProps {
  marcos: Marco[];
  /** a meta à vista (já tem / alvo / %), com a mesma projeção do marco dela; null sem meta */
  meta: CartaoMeta | null;
  className?: string;
}

export function Jornada({ marcos, meta, className }: JornadaProps) {
  return (
    <ol aria-label="Seu caminho" className={cn("grid", className)}>
      {marcos.map((marco, i) => {
        const daMeta = meta !== null && ehMarcoDaMeta(marco);
        const ultimo = i === marcos.length - 1;
        // o passo de agora e a meta são o que a pessoa procura: os dois em destaque
        const destaque = marco.estado === "atual" || (daMeta && marco.estado !== "feito");
        return (
          <li
            key={marco.id}
            aria-current={marco.estado === "atual" ? "step" : undefined}
            className={cn("grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3", !ultimo && "pb-3.5")}
            style={{ "--i": i, ...fio(marco) } as CSSProperties}
          >
            {/* a coluna do marcador: o ponto e, embaixo, o fio que estica até o próximo passo */}
            {/* -mb: a coluna entra no respiro do passo (pb) e o fio chega até o próximo marcador */}
            <span aria-hidden="true" className={cn("flex flex-col items-center", !ultimo && "-mb-3.5")}>
              <span className="flex h-7 shrink-0 items-center justify-center">
                <Marcador marco={marco} icone={daMeta ? meta.icone : null} indice={i} />
              </span>
              {!ultimo && <span className="jornada-fio mt-1 mb-0.5 flex-1" />}
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  "leading-7",
                  destaque ? "text-base font-extrabold text-foreground sm:text-lg" : "text-sm font-bold text-ink-2",
                  marco.estado === "feito" && "text-ink-2",
                )}
              >
                {marco.estado === "feito" && <span className="sr-only">Feito: </span>}
                {marco.rotulo}
                <Prazo marco={marco} />
              </p>
              <Quando marco={marco} />
              {daMeta && <ProgressoDaMeta meta={meta} />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Marcador({ marco, icone, indice }: { marco: Marco; icone: string | null; indice: number }) {
  if (marco.estado === "feito") {
    return (
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <CheckDraw className="size-3.5" strokeWidth={3} delay={200 + indice * 140} />
      </span>
    );
  }
  if (icone !== null) {
    return (
      <span
        className={cn(
          "flex size-6 items-center justify-center rounded-full bg-accent text-primary ring-1 ring-primary/30",
          marco.estado === "atual" && "marcador-pulso",
        )}
      >
        <IconeCategoria icone={icone} className="size-3.5" />
      </span>
    );
  }
  if (marco.estado === "atual") {
    return <span className="marcador-pulso size-3 rounded-full bg-primary ring-4 ring-primary/20" />;
  }
  return <span className="size-3 rounded-full border-2 border-ink-3 bg-card" />;
}

/** " em 3 meses" — o prazo colado no nome do passo */
function Prazo({ marco }: { marco: Marco }) {
  if (marco.estado === "feito" || marco.meses === null) return null;
  if (marco.meses === 0) return <> este mês</>;
  return (
    <>
      {" "}
      em <CountUp value={marco.meses} format={formatarPrazo} className="tnum" />
    </>
  );
}

/** a segunda linha: até quando, ou por que não tem prazo */
function Quando({ marco }: { marco: Marco }) {
  if (marco.estado === "feito") return null;
  if (marco.semPrazo) return <p className="text-sm font-bold text-warn">sem prazo nesse ritmo</p>;
  if (marco.meses === null) return <p className="text-sm text-ink-3">depois do passo de antes</p>;
  if (!marco.mesExtenso) return null;
  return <p className="text-sm text-ink-2">até {marco.mesExtenso}</p>;
}

/** "R$ 30.000 de R$ 50.000 · 60%" e a barra — o quanto já tem da meta */
export function ProgressoDaMeta({ meta, className }: { meta: CartaoMeta; className?: string }) {
  if (!(meta.valorAlvo > 0)) return null;
  return (
    <div className={cn("mt-2.5 max-w-sm", className)}>
      <p className="flex items-baseline justify-between gap-3 text-sm text-ink-2 tnum">
        <span className="min-w-0">
          <span className="font-extrabold text-foreground">
            <CountUp value={meta.jaTem} />
          </span>{" "}
          de {formatBRL(meta.valorAlvo)}
        </span>
        <span className="shrink-0 font-extrabold text-primary">{meta.pct}%</span>
      </p>
      <BarraProgresso
        atual={meta.jaTem}
        alvo={meta.valorAlvo}
        rotulo={`${meta.nome}: ${formatBRL(meta.jaTem)} de ${formatBRL(meta.valorAlvo)}`}
        className="mt-1.5"
      />
    </div>
  );
}
