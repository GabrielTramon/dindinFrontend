"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatarMes, type MesDaCarteira } from "@/domain";
import { marcasDoEixo } from "@/lib/eixo";
import { formatBRL, formatBRLCurto } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BotaoTabela, CaixaDaDica, ChaveSerie, deslocamentoDaDica, indicesDoEixo, useLargura } from "./grafico-comum";

/*
  A carteira mês a mês: quanto valia (patrimônio, a área esmeralda — a série
  que a tela quer mostrar) e quanto estava aplicado (a linha cinza, o
  contexto). A distância entre as duas é o ganho. Forma de destaque da skill
  de dataviz: um tom + cinza, os tokens chart-1 e chart-base (validados contra
  o card nos dois temas), linhas de 2px, área a 10%, grade em fio, um eixo só.

  A régua vertical acha o mês mais perto do ponteiro (ninguém mira numa linha
  de 2px); a dica mostra as duas séries. No teclado, as setas andam de mês em
  mês e o leitor de tela ouve os valores. Tudo também está na tabela.
*/

const ALTURA = 232;

const brlMes = (m: MesDaCarteira) => formatarMes(m.mes, { anoCompleto: true });

export function GraficoEvolucao({ meses, className }: { meses: MesDaCarteira[]; className?: string }) {
  const [area, largura] = useLargura<HTMLDivElement>();
  const [ativo, setAtivo] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const idTabela = useId();
  const idLeitura = useId();
  const n = meses.length;
  if (n === 0) return null;

  const maximo = Math.max(0, ...meses.map((m) => Math.max(m.patrimonio, m.aplicado)));
  const marcas = marcasDoEixo(maximo);
  const topo = marcas[marcas.length - 1] || 1;
  const x = (i: number) => (n <= 1 ? largura / 2 : (i / (n - 1)) * largura);
  const y = (v: number) => ALTURA - (Math.max(0, v) / topo) * ALTURA;
  const caminho = (campo: "patrimonio" | "aplicado") =>
    meses.map((m, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(m[campo]).toFixed(1)}`).join(" ");
  const linhaPatrimonio = caminho("patrimonio");
  const preenchimento = `${linhaPatrimonio} L${x(n - 1).toFixed(1)},${ALTURA} L${x(0).toFixed(1)},${ALTURA} Z`;
  const rotulos = indicesDoEixo(n, largura < 480 ? 4 : 6);
  const destaque = ativo === null ? null : meses[ativo];
  const ultimo = meses[n - 1]!;

  function indiceDoPonteiro(evento: PointerEvent<HTMLDivElement>): number {
    const caixa = evento.currentTarget.getBoundingClientRect();
    const fracao = caixa.width > 0 ? (evento.clientX - caixa.left) / caixa.width : 1;
    return Math.min(n - 1, Math.max(0, Math.round(fracao * (n - 1))));
  }

  function teclado(evento: KeyboardEvent<HTMLDivElement>) {
    const atual = ativo ?? n - 1;
    const proximo =
      evento.key === "ArrowLeft" ? atual - 1 : evento.key === "ArrowRight" ? atual + 1 : evento.key === "Home" ? 0 : evento.key === "End" ? n - 1 : null;
    if (proximo === null) return;
    evento.preventDefault();
    setAtivo(Math.min(n - 1, Math.max(0, proximo)));
  }

  const resumo =
    n === 1
      ? `Em ${brlMes(ultimo)}, patrimônio de ${formatBRL(ultimo.patrimonio)} com ${formatBRL(ultimo.aplicado)} aplicados.`
      : `De ${brlMes(meses[0]!)} a ${brlMes(ultimo)}, o patrimônio foi de ${formatBRL(meses[0]!.patrimonio)} a ${formatBRL(ultimo.patrimonio)}, com ${formatBRL(ultimo.aplicado)} aplicados no fim. Use as setas pra ver cada mês.`;

  return (
    <figure className={cn("min-w-0", className)}>
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-2">
        <span className="inline-flex items-center gap-2">
          <ChaveSerie forma="area" className="bg-chart-1" />
          Patrimônio
        </span>
        <span className="inline-flex items-center gap-2">
          <ChaveSerie forma="linha" className="bg-chart-base" />
          Aplicado
        </span>
      </figcaption>

      {/* pt-3: o número do topo do eixo fica meio acima da área (está centrado na linha) */}
      <div className="mt-4 grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-3 pt-3">
        <div aria-hidden="true" className="relative" style={{ height: ALTURA }}>
          {marcas.map((m) => (
            <span
              key={m}
              className="absolute right-0 translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground tnum"
              style={{ bottom: `${(m / topo) * 100}%` }}
            >
              {formatBRLCurto(m)}
            </span>
          ))}
        </div>

        <div
          ref={area}
          role="group"
          aria-roledescription="gráfico"
          aria-label={resumo}
          aria-describedby={idLeitura}
          tabIndex={0}
          className="relative cursor-crosshair touch-pan-y rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
          style={{ height: ALTURA }}
          onPointerMove={(e) => setAtivo(indiceDoPonteiro(e))}
          onPointerDown={(e) => setAtivo(indiceDoPonteiro(e))}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setAtivo(null);
          }}
          onKeyDown={teclado}
          onFocus={() => setAtivo((a) => a ?? n - 1)}
          onBlur={() => setAtivo(null)}
        >
          {marcas.map((m) => (
            <span
              key={m}
              aria-hidden="true"
              className={cn("absolute inset-x-0 h-px", m === 0 ? "bg-border-strong" : "bg-border/70")}
              style={{ bottom: `${(m / topo) * 100}%` }}
            />
          ))}

          {largura > 0 && (
            <svg aria-hidden="true" width={largura} height={ALTURA} className="absolute inset-0 overflow-visible">
              {/* a chave remonta o desenho quando o período muda: a linha se desenha de novo */}
              <g key={`${meses[0]!.mes}-${n}`}>
                <path d={preenchimento} className="area-surge fill-chart-1/10" />
                <path
                  d={caminho("aplicado")}
                  pathLength={1}
                  className="traco-desenha fill-none stroke-chart-base"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <path
                  d={linhaPatrimonio}
                  pathLength={1}
                  className="traco-desenha fill-none stroke-chart-1"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
              {destaque && ativo !== null ? (
                <>
                  <line x1={x(ativo)} x2={x(ativo)} y1={0} y2={ALTURA} className="stroke-border-strong" strokeWidth={1} />
                  <circle cx={x(ativo)} cy={y(destaque.aplicado)} r={4} className="fill-chart-base stroke-card" strokeWidth={2} />
                  <circle cx={x(ativo)} cy={y(destaque.patrimonio)} r={5} className="fill-chart-1 stroke-card" strokeWidth={2} />
                </>
              ) : (
                <circle cx={x(n - 1)} cy={y(ultimo.patrimonio)} r={4.5} className="fill-chart-1 stroke-card" strokeWidth={2} />
              )}
            </svg>
          )}

          {destaque && ativo !== null && largura > 0 && (
            <CaixaDaDica style={{ left: x(ativo), transform: deslocamentoDaDica(n <= 1 ? 0.5 : ativo / (n - 1)) }}>
              <p className="text-xs text-muted-foreground">{brlMes(destaque)}</p>
              <p className="mt-1 flex items-center gap-2">
                <ChaveSerie forma="area" className="bg-chart-1" />
                <span className="font-extrabold tnum">{formatBRL(destaque.patrimonio)}</span>
                <span className="text-xs text-muted-foreground">patrimônio</span>
              </p>
              <p className="flex items-center gap-2">
                <ChaveSerie forma="linha" className="bg-chart-base" />
                <span className="font-bold tnum">{formatBRL(destaque.aplicado)}</span>
                <span className="text-xs text-muted-foreground">aplicado</span>
              </p>
              <Diferenca valor={destaque.patrimonio - destaque.aplicado} />
            </CaixaDaDica>
          )}
        </div>

        <span aria-hidden="true" />
        <div aria-hidden="true" className="relative h-6 pt-2">
          {meses.map((m, i) =>
            rotulos.has(i) ? (
              <span
                key={m.mes}
                className="absolute text-xs whitespace-nowrap text-muted-foreground tnum"
                style={{
                  left: x(i),
                  transform: n === 1 ? "translateX(-50%)" : i === 0 ? "none" : i === n - 1 ? "translateX(-100%)" : "translateX(-50%)",
                }}
              >
                {formatarMes(m.mes)}
              </span>
            ) : null,
          )}
        </div>
      </div>

      {/* o que a régua mostra, pro leitor de tela (as setas mudam o mês) */}
      <p id={idLeitura} aria-live="polite" className="sr-only">
        {destaque
          ? `${brlMes(destaque)}: patrimônio ${formatBRL(destaque.patrimonio)}, aplicado ${formatBRL(destaque.aplicado)}.`
          : ""}
      </p>

      <div className="mt-3 flex justify-end">
        <BotaoTabela aberta={tabela} onClick={() => setTabela((t) => !t)} controla={idTabela} />
      </div>
      {tabela && (
        <div id={idTabela} className="enter-up mt-2 max-h-80 overflow-y-auto rounded-xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">A carteira mês a mês</caption>
            <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Mês</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Aplicado</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Patrimônio</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Ganho</th>
              </tr>
            </thead>
            <tbody className="tnum">
              {[...meses].reverse().map((m) => (
                <tr key={m.mes} className="border-t">
                  <th scope="row" className="px-3 py-2 text-left font-semibold">{brlMes(m)}</th>
                  <td className="px-3 py-2 text-right">{formatBRL(m.aplicado)}</td>
                  <td className="px-3 py-2 text-right font-bold">{formatBRL(m.patrimonio)}</td>
                  <td className={cn("px-3 py-2 text-right", m.patrimonio - m.aplicado < 0 ? "text-warn" : "text-ink-2")}>
                    {comSinal(m.patrimonio - m.aplicado)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}

/** "+R$ 120" / "−R$ 40" / "R$ 0" */
export function comSinal(valor: number): string {
  const arredondado = Math.round(valor);
  if (arredondado === 0) return formatBRL(0);
  return `${arredondado > 0 ? "+" : "−"}${formatBRL(Math.abs(arredondado))}`;
}

function Diferenca({ valor }: { valor: number }) {
  return (
    <p className={cn("mt-1 border-t pt-1 text-xs font-bold tnum", Math.round(valor) < 0 ? "text-warn" : "text-ink-2")}>
      {comSinal(valor)} sobre o aplicado
    </p>
  );
}
