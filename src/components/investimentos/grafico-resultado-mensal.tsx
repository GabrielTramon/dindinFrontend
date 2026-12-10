"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { staggerStyle } from "@/components/motion/stagger";
import { formatarMes } from "@/domain";
import { marcasDoEixo } from "@/lib/eixo";
import { formatBRL, formatBRLCurto } from "@/lib/format";
import { cn } from "@/lib/utils";
import { nomeDoMes, type ResultadoDoMes } from "./balanco";
import { BotaoTabela, CaixaDaDica, ChaveSerie, deslocamentoDaDica, indicesDoEixo } from "./grafico-comum";

/*
  O lucro ou o prejuízo de cada mês do semestre ou do ano, em colunas que
  saem de um zero só (skill de dataviz: polaridade = diverging): pra cima e no
  verde, lucro; pra baixo e no terracota, prejuízo. O lado do zero e o sinal
  escrito na dica e na tabela dizem qual é — a cor nunca diz sozinha. Tokens
  `chart-lucro`/`chart-prejuizo`, validados no script da skill (globals.css).

  Colunas de até 24px, ponta arredondada de 4px longe do zero e base reta no
  zero, 2px de respiro. Cada mês leva pro balanço dele: no mouse, um clique;
  no toque, o primeiro toque mostra a dica e o segundo abre; no teclado,
  setas andam e Enter abre.
*/

const ALTURA = 168;

/** o número redondo do eixo logo acima do maior valor */
function ultimaMarca(maximo: number): number {
  const marcas = marcasDoEixo(maximo, 2);
  return marcas[marcas.length - 1] || maximo;
}

/** "+R$ 350" / "−R$ 120" / "R$ 0" */
function sinalizado(valor: number): string {
  const r = Math.round(valor);
  if (r === 0) return formatBRL(0);
  return `${r > 0 ? "+" : "−"}${formatBRL(Math.abs(r))}`;
}

function fraseDoMes(m: ResultadoDoMes): string {
  const r = Math.round(m.resultado);
  if (r > 0) return `Lucro de ${formatBRL(r)}`;
  if (r < 0) return `Prejuízo de ${formatBRL(-r)}`;
  return "Sem lucro nem prejuízo";
}

export function GraficoResultadoMensal({ meses, onAbrirMes }: { meses: ResultadoDoMes[]; onAbrirMes: (mes: string) => void }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const [toque, setToque] = useState(false);
  /** no toque: o mês que já estava com a dica quando o dedo encostou (o segundo toque abre) */
  const antesDoToque = useRef<number | null>(null);
  const idTabela = useId();
  const idLeitura = useId();
  const n = meses.length;
  const maiorLucro = Math.max(0, ...meses.map((m) => m.resultado));
  const maiorPrejuizo = Math.max(0, ...meses.map((m) => -m.resultado));

  if (n === 0 || (Math.round(maiorLucro) === 0 && Math.round(maiorPrejuizo) === 0)) {
    return (
      <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-pretty text-muted-foreground">
        Nenhum lucro nem prejuízo nesses meses.
      </p>
    );
  }

  // números redondos dos dois lados do zero; o zero fica onde a escala manda
  const topoLucro = maiorLucro > 0 ? ultimaMarca(maiorLucro) : 0;
  const topoPrejuizo = maiorPrejuizo > 0 ? ultimaMarca(maiorPrejuizo) : 0;
  const rotulos = indicesDoEixo(n, n > 6 ? 6 : n);
  const escala = topoLucro + topoPrejuizo;
  /** a altura do zero, de baixo pra cima, em fração */
  const zero = topoPrejuizo / escala;
  // o "R$ 0" some quando encosta num dos extremos (a linha do zero continua, mais forte)
  const zeroEncosta = (topoLucro > 0 && (1 - zero) * ALTURA < 18) || (topoPrejuizo > 0 && zero * ALTURA < 18);
  const marcas = [
    ...(topoLucro > 0 ? [{ valor: topoLucro, posicao: 1, rotulo: true }] : []),
    { valor: 0, posicao: zero, rotulo: !zeroEncosta },
    ...(topoPrejuizo > 0 ? [{ valor: -topoPrejuizo, posicao: 0, rotulo: true }] : []),
  ];
  const destaque = ativo === null ? null : meses[ativo]!;
  const somaLucro = meses.filter((m) => m.resultado > 0).reduce((s, m) => s + m.resultado, 0);
  const somaPrejuizo = meses.filter((m) => m.resultado < 0).reduce((s, m) => s + m.resultado, 0);

  function teclado(evento: KeyboardEvent<HTMLDivElement>) {
    const atual = ativo ?? n - 1;
    if (evento.key === "Enter" || evento.key === " ") {
      evento.preventDefault();
      onAbrirMes(meses[atual]!.mes);
      return;
    }
    const proximo =
      evento.key === "ArrowLeft" ? atual - 1 : evento.key === "ArrowRight" ? atual + 1 : evento.key === "Home" ? 0 : evento.key === "End" ? n - 1 : null;
    if (proximo === null) return;
    evento.preventDefault();
    setAtivo(Math.min(n - 1, Math.max(0, proximo)));
  }

  const resumo =
    `Lucro e prejuízo de cada mês, de ${nomeDoMes(meses[0]!.mes)} a ${nomeDoMes(meses[n - 1]!.mes)}: ` +
    `${formatBRL(somaLucro)} de lucro e ${formatBRL(-somaPrejuizo)} de prejuízo nos meses somados. Use as setas pra ver cada mês e Enter pra abrir o balanço dele.`;

  return (
    <figure className="min-w-0">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <ChaveSerie forma="area" className="bg-chart-lucro" />
          Lucro (pra cima)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ChaveSerie forma="area" className="bg-chart-prejuizo" />
          Prejuízo (pra baixo)
        </span>
      </div>

      <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 pt-4">
        <div aria-hidden="true" className="relative" style={{ height: ALTURA }}>
          {marcas
            .filter((m) => m.rotulo)
            .map((m) => (
              <span
                key={m.valor}
                className="absolute right-0 translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground tnum"
                style={{ bottom: `${m.posicao * 100}%` }}
              >
                {m.valor < 0 ? `−${formatBRLCurto(-m.valor)}` : formatBRLCurto(m.valor)}
              </span>
            ))}
        </div>

        <div
          role="group"
          aria-roledescription="gráfico"
          aria-label={resumo}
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
            {meses.map((m, i) => {
              const r = m.resultado;
              const altura = (Math.abs(r) / escala) * 100;
              return (
                <div
                  key={m.mes}
                  className="relative h-full min-w-0 flex-1 cursor-pointer"
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") setAtivo(i);
                  }}
                  onPointerDown={(e) => {
                    antesDoToque.current = ativo;
                    setToque(e.pointerType !== "mouse");
                    setAtivo(i);
                  }}
                  onClick={() => {
                    // no mouse a dica já estava aberta (hover); no toque, só o segundo toque abre
                    if (!toque || antesDoToque.current === i) onAbrirMes(m.mes);
                  }}
                >
                  {Math.round(r) !== 0 && (
                    <span
                      className={cn(
                        "absolute inset-x-0 mx-auto block w-full max-w-6 transition-opacity duration-(--duration-base) motion-reduce:transition-none",
                        r > 0 ? "grow-in-y rounded-t-[4px] bg-chart-lucro" : "grow-in-y rounded-b-[4px] bg-chart-prejuizo",
                        ativo !== null && ativo !== i && "opacity-45",
                      )}
                      style={{
                        bottom: r > 0 ? `${zero * 100}%` : `${zero * 100 - altura}%`,
                        height: `${altura}%`,
                        // o prejuízo cresce do zero pra baixo
                        ...(r < 0 ? { transformOrigin: "top center" } : {}),
                        ...staggerStyle(Math.min(i, 24)),
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {destaque && ativo !== null && (
            <CaixaDaDica
              className="min-w-40"
              style={{ left: `${((ativo + 0.5) / n) * 100}%`, transform: deslocamentoDaDica((ativo + 0.5) / n) }}
            >
              <p className="text-xs text-muted-foreground first-letter:uppercase">{nomeDoMes(destaque.mes)}</p>
              <p className="font-extrabold tnum">{sinalizado(destaque.resultado)}</p>
              <p className="text-xs text-muted-foreground">{fraseDoMes(destaque)}</p>
              <p className="mt-1 text-xs font-semibold text-primary">
                {toque ? "Toque de novo pra ver o mês" : "Clique pra ver o mês"}
              </p>
            </CaixaDaDica>
          )}
        </div>

        <span aria-hidden="true" />
        <div aria-hidden="true" className="flex gap-0.5 pt-2">
          {meses.map((m, i) => (
            <span key={m.mes} className="min-w-0 flex-1 text-center text-xs whitespace-nowrap text-muted-foreground tnum">
              {rotulos.has(i) ? formatarMes(m.mes) : ""}
            </span>
          ))}
        </div>
      </div>

      <p id={idLeitura} aria-live="polite" className="sr-only">
        {destaque ? `${nomeDoMes(destaque.mes)}: ${fraseDoMes(destaque)}.` : ""}
      </p>

      <div className="mt-2 flex justify-end">
        <BotaoTabela aberta={tabela} onClick={() => setTabela((t) => !t)} controla={idTabela} />
      </div>
      {tabela && (
        <div id={idTabela} className="enter-up mt-2 max-h-72 overflow-y-auto rounded-xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">Lucro e prejuízo de cada mês</caption>
            <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Mês</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">Resultado</th>
              </tr>
            </thead>
            <tbody className="tnum">
              {meses.map((m) => (
                <tr key={m.mes} className="border-t">
                  <th scope="row" className="px-3 py-1 text-left font-semibold">
                    <button
                      type="button"
                      onClick={() => onAbrirMes(m.mes)}
                      className="min-h-11 rounded-md text-left font-semibold underline-offset-4 outline-none first-letter:uppercase hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      {nomeDoMes(m.mes)}
                    </button>
                  </th>
                  <td className="px-3 py-1 text-right">
                    {sinalizado(m.resultado)}
                    <span className="sr-only"> ({fraseDoMes(m).toLowerCase()})</span>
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
