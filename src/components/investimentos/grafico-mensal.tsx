"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { staggerStyle } from "@/components/motion/stagger";
import { formatarMes, type MesDaCarteira } from "@/domain";
import { marcasDoEixo } from "@/lib/eixo";
import { formatBRL, formatBRLCurto } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BotaoTabela, CaixaDaDica, deslocamentoDaDica, indicesDoEixo } from "./grafico-comum";

/*
  Uma medida por mês em colunas: o que entrou (aportes) ou o que caiu na conta
  (proventos). Uma série só, então sem legenda: o título diz o que é. Colunas
  de no máximo 24px com ponta arredondada de 4px e base reta, 2px de respiro,
  eixo com números redondos. Cada coluna é o alvo do ponteiro (a coluna
  inteira, até o topo); no teclado, as setas andam de mês em mês.
*/

const ALTURA = 176;

export function GraficoMensal({
  meses,
  campo,
  nome,
  vazio,
}: {
  meses: MesDaCarteira[];
  campo: "aportes" | "proventos";
  /** "aportes", "proventos" — na dica e na tabela */
  nome: string;
  /** a frase quando todos os meses estão zerados */
  vazio: string;
}) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const idTabela = useId();
  const idLeitura = useId();
  const n = meses.length;
  const maximo = Math.max(0, ...meses.map((m) => m[campo]));

  if (n === 0 || maximo <= 0) {
    return <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-pretty text-muted-foreground">{vazio}</p>;
  }

  const marcas = marcasDoEixo(maximo, 3);
  const topo = marcas[marcas.length - 1] || 1;
  const rotulos = indicesDoEixo(n, n > 8 ? 4 : n);
  const destaque = ativo === null ? null : meses[ativo];
  const total = meses.reduce((s, m) => s + m[campo], 0);

  function teclado(evento: KeyboardEvent<HTMLDivElement>) {
    const atual = ativo ?? n - 1;
    const proximo =
      evento.key === "ArrowLeft" ? atual - 1 : evento.key === "ArrowRight" ? atual + 1 : evento.key === "Home" ? 0 : evento.key === "End" ? n - 1 : null;
    if (proximo === null) return;
    evento.preventDefault();
    setAtivo(Math.min(n - 1, Math.max(0, proximo)));
  }

  const resumo = `${nome} de ${formatarMes(meses[0]!.mes, { anoCompleto: true })} a ${formatarMes(meses[n - 1]!.mes, { anoCompleto: true })}: ${formatBRL(total)} no total. Use as setas pra ver cada mês.`;

  return (
    <figure className="min-w-0">
      <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 pt-3">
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
              key={m}
              aria-hidden="true"
              className={cn("absolute inset-x-0 h-px", m === 0 ? "bg-border-strong" : "bg-border/70")}
              style={{ bottom: `${(m / topo) * 100}%` }}
            />
          ))}
          <div aria-hidden="true" className="absolute inset-0 flex items-end gap-0.5">
            {meses.map((m, i) => (
              <div
                key={m.mes}
                className="flex h-full min-w-0 flex-1 cursor-default items-end justify-center"
                onPointerEnter={() => setAtivo(i)}
                onPointerDown={() => setAtivo(i)}
              >
                {m[campo] > 0 && (
                  <span
                    className={cn(
                      "grow-in-y block w-full max-w-6 rounded-t-[4px] bg-chart-1 transition-opacity duration-(--duration-base) motion-reduce:transition-none",
                      ativo !== null && ativo !== i && "opacity-45",
                    )}
                    style={{ height: `${(m[campo] / topo) * 100}%`, ...staggerStyle(Math.min(i, 24)) }}
                  />
                )}
              </div>
            ))}
          </div>
          {destaque && ativo !== null && (
            <CaixaDaDica
              className="min-w-36"
              style={{ left: `${((ativo + 0.5) / n) * 100}%`, transform: deslocamentoDaDica((ativo + 0.5) / n) }}
            >
              <p className="text-xs text-muted-foreground">{formatarMes(destaque.mes, { anoCompleto: true })}</p>
              <p className="font-extrabold tnum">{formatBRL(destaque[campo])}</p>
              <p className="text-xs text-muted-foreground">{nome}</p>
            </CaixaDaDica>
          )}
        </div>

        <span aria-hidden="true" />
        <div aria-hidden="true" className="flex gap-0.5 pt-2">
          {meses.map((m, i) => (
            <span
              key={m.mes}
              className={cn(
                "min-w-0 flex-1 text-center text-xs whitespace-nowrap text-muted-foreground tnum",
                i === n - 1 && n > 8 && "text-right",
                i === 0 && n > 8 && "text-left",
              )}
            >
              {rotulos.has(i) ? formatarMes(m.mes) : ""}
            </span>
          ))}
        </div>
      </div>

      <p id={idLeitura} aria-live="polite" className="sr-only">
        {destaque ? `${formatarMes(destaque.mes, { anoCompleto: true })}: ${formatBRL(destaque[campo])} de ${nome}.` : ""}
      </p>

      <div className="mt-2 flex justify-end">
        <BotaoTabela aberta={tabela} onClick={() => setTabela((t) => !t)} controla={idTabela} />
      </div>
      {tabela && (
        <div id={idTabela} className="enter-up mt-2 max-h-64 overflow-y-auto rounded-xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">{`${nome} mês a mês`}</caption>
            <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">Mês</th>
                <th scope="col" className="px-3 py-2 text-right font-bold">
                  {nome.charAt(0).toUpperCase() + nome.slice(1)}
                </th>
              </tr>
            </thead>
            <tbody className="tnum">
              {[...meses].reverse().map((m) => (
                <tr key={m.mes} className="border-t">
                  <th scope="row" className="px-3 py-2 text-left font-semibold">{formatarMes(m.mes, { anoCompleto: true })}</th>
                  <td className="px-3 py-2 text-right">{formatBRL(m[campo])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </figure>
  );
}
