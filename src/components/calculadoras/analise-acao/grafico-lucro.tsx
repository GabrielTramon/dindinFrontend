"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { BotaoTabela, CaixaDaDica, deslocamentoDaDica } from "@/components/investimentos/grafico-comum";
import { marcasDoEixo } from "@/lib/eixo";
import { cn } from "@/lib/utils";
import type { LucroNaNota } from "./nota";
import {
  fraseDoLucro,
  legendaDaMedia,
  lucroDoPeriodo,
  periodoDaBase,
  reais,
  resumoDoGraficoDoLucro,
  rotuloDoAgora,
  TEXTO_DO_LUCRO,
} from "./textos";

/*
  O lucro de cada ano da média e o de agora (os últimos 12 meses ou o último
  ano), em colunas, com a linha da média. Skill de dataviz, forma de destaque:
  é uma série só e o ponto é UMA coluna — a de agora, em chart-1; os anos da
  média ficam em chart-base, de contexto. Prejuízo desce do zero (o lado do
  zero e a palavra na dica e na tabela dizem; a cor não muda).

  Colunas de até 24px, ponta de 4px longe do zero e base reta nele, 2px de
  respiro; grade e eixo em fio de 1px. A média é uma linha de referência com a
  legenda em cima do gráfico (escrita na ponta da linha, batia na coluna de
  agora sempre que ela passa da média). Hover, toque e setas do teclado mostram a dica de cada coluna;
  "Ver em tabela" é o gêmeo acessível. Os números grandes estão na frase
  embaixo (fraseDoLucro), a mesma do resumo.
*/

const ALTURA = 120;

function ultimaMarca(maximo: number): number {
  const marcas = marcasDoEixo(maximo, 2);
  return marcas[marcas.length - 1] || maximo;
}

interface Coluna {
  rotulo: string;
  lucro: number;
  agora: boolean;
}

export function GraficoLucro({ lucro, className }: { lucro: LucroNaNota; className?: string }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const idTabela = useId();
  const idLeitura = useId();

  const colunas: Coluna[] = [
    ...lucro.base.map((a) => ({ rotulo: String(a.ano), lucro: a.lucro, agora: false })),
    { rotulo: rotuloDoAgora(lucro), lucro: lucro.agora.lucro, agora: true },
  ];
  const n = colunas.length;
  const maior = Math.max(0, lucro.media, ...colunas.map((c) => c.lucro));
  const menor = Math.max(0, -lucro.media, ...colunas.map((c) => -c.lucro));
  const topo = maior > 0 ? ultimaMarca(maior) : 0;
  const fundo = menor > 0 ? ultimaMarca(menor) : 0;
  const escala = topo + fundo || 1;
  /** a altura do zero, de baixo pra cima, em fração */
  const zero = fundo / escala;
  const alturaDaMedia = zero + lucro.media / escala;
  const marcas = [
    ...(topo > 0 ? [{ valor: topo, posicao: 1 }] : []),
    { valor: 0, posicao: zero },
    ...(fundo > 0 ? [{ valor: -fundo, posicao: 0 }] : []),
  ];
  const destaque = ativo === null ? null : colunas[ativo]!;

  function teclado(evento: KeyboardEvent<HTMLDivElement>) {
    const atual = ativo ?? n - 1;
    const proximo =
      evento.key === "ArrowLeft"
        ? atual - 1
        : evento.key === "ArrowRight"
          ? atual + 1
          : evento.key === "Home"
            ? 0
            : evento.key === "End"
              ? n - 1
              : null;
    if (proximo === null) return;
    evento.preventDefault();
    setAtivo(Math.min(n - 1, Math.max(0, proximo)));
  }

  return (
    <figure className={cn("grid min-w-0 gap-3 rounded-2xl border bg-card p-4 sm:p-5", className)}>
      <figcaption className="eyebrow">{TEXTO_DO_LUCRO.titulo}</figcaption>
      {lucro.media !== 0 && (
        <p className="-mt-1 flex items-center gap-2 text-xs font-semibold text-ink-2 tnum">
          <span aria-hidden="true" className="h-px w-4 shrink-0 bg-foreground/55" />
          {legendaDaMedia(lucro)}
        </p>
      )}

      <div className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-3 pt-2">
        <div aria-hidden="true" className="relative" style={{ height: ALTURA }}>
          {marcas.map((m) => (
            <span
              key={m.valor}
              className="absolute right-0 translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground tnum"
              style={{ bottom: `${m.posicao * 100}%` }}
            >
              {reais(m.valor)}
            </span>
          ))}
        </div>

        <div
          role="group"
          aria-roledescription="gráfico"
          aria-label={resumoDoGraficoDoLucro(lucro)}
          aria-describedby={idLeitura}
          tabIndex={0}
          className="relative touch-pan-y rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
          style={{ height: ALTURA }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setAtivo(null);
          }}
          onKeyDown={teclado}
          onFocus={() => setAtivo((a) => a ?? n - 1)}
          onBlur={() => setAtivo(null)}
        >
          {marcas.map((m) => (
            <span
              key={m.valor}
              aria-hidden="true"
              className={cn("absolute inset-x-0 h-px", m.valor === 0 ? "bg-border-strong" : "bg-border/70")}
              style={{ bottom: `${m.posicao * 100}%` }}
            />
          ))}
          <div aria-hidden="true" className="absolute inset-0 flex gap-0.5">
            {colunas.map((c, i) => {
              const altura = (Math.abs(c.lucro) / escala) * 100;
              const positivo = c.lucro >= 0;
              return (
                <div
                  key={c.rotulo}
                  className="relative h-full min-w-0 flex-1"
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") setAtivo(i);
                  }}
                  onPointerDown={() => setAtivo(i)}
                >
                  <span
                    className={cn(
                      "absolute inset-x-0 mx-auto block w-full max-w-6 transition-opacity duration-(--duration-base) motion-reduce:transition-none",
                      positivo ? "rounded-t-[4px]" : "rounded-b-[4px]",
                      c.agora ? "bg-chart-1" : "bg-chart-base",
                      ativo !== null && ativo !== i && "opacity-45",
                    )}
                    style={{
                      bottom: positivo ? `${zero * 100}%` : `${zero * 100 - altura}%`,
                      height: `${altura}%`,
                    }}
                  />
                </div>
              );
            })}
          </div>
          {/* a média: linha de referência por cima das colunas (a legenda está em cima do gráfico) */}
          {lucro.media !== 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-px bg-foreground/55"
              style={{ bottom: `${alturaDaMedia * 100}%` }}
            />
          )}
          {destaque && ativo !== null && (
            <CaixaDaDica
              className="min-w-36"
              style={{ left: `${((ativo + 0.5) / n) * 100}%`, transform: deslocamentoDaDica((ativo + 0.5) / n) }}
            >
              <p className="font-extrabold tnum">{reais(destaque.lucro)}</p>
              <p className="text-xs text-muted-foreground">
                {destaque.agora && lucro.agora.ate ? `Últimos 12 meses` : destaque.rotulo}
                {destaque.lucro < 0 ? " · prejuízo" : ""}
              </p>
            </CaixaDaDica>
          )}
        </div>

        <span aria-hidden="true" />
        <div aria-hidden="true" className="flex gap-0.5 pt-2">
          {colunas.map((c) => (
            <span
              key={c.rotulo}
              className={cn(
                "min-w-0 flex-1 text-center text-xs whitespace-nowrap tnum",
                c.agora ? "font-extrabold text-foreground" : "text-muted-foreground",
              )}
            >
              {c.rotulo}
            </span>
          ))}
        </div>
      </div>

      <p id={idLeitura} aria-live="polite" className="sr-only">
        {destaque ? `${destaque.rotulo}: ${lucroDoPeriodo(destaque.lucro)}.` : ""}
      </p>

      <p className="text-sm text-pretty text-ink-2">{fraseDoLucro(lucro)}</p>

      <div className="-mt-1 flex justify-end">
        <BotaoTabela aberta={tabela} onClick={() => setTabela((t) => !t)} controla={idTabela} />
      </div>
      {tabela && (
        <div id={idTabela} className="enter-up overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">{TEXTO_DO_LUCRO.titulo}</caption>
            <thead className="bg-card text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">
                  Período
                </th>
                <th scope="col" className="px-3 py-2 text-right font-bold">
                  Lucro
                </th>
              </tr>
            </thead>
            <tbody className="tnum">
              {colunas.map((c) => (
                <tr key={c.rotulo} className="border-t">
                  <th scope="row" className={cn("px-3 py-2 text-left", c.agora ? "font-extrabold" : "font-semibold")}>
                    {c.agora && lucro.agora.ate ? "Últimos 12 meses" : c.rotulo}
                  </th>
                  <td className="px-3 py-2 text-right">{reais(c.lucro)}</td>
                </tr>
              ))}
              <tr className="border-t">
                <th scope="row" className="px-3 py-2 text-left font-semibold">
                  Média de {periodoDaBase(lucro)}
                </th>
                <td className="px-3 py-2 text-right">{reais(lucro.media)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
