"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  BotaoTabela,
  CaixaDaDica,
  deslocamentoDaDica,
  indicesDoEixo,
  useLargura,
} from "@/components/investimentos/grafico-comum";
import { marcasEntre } from "@/lib/eixo";
import type { PontoDoPreco } from "@/lib/historico-de-preco";
import { cn } from "@/lib/utils";
import type { PeriodoDoPreco } from "./nota";
import {
  dataDoPonto,
  fraseDoPreco,
  precoEmReais,
  rotuloDoEixoDoPreco,
  TEXTO_DO_GRAFICO_DE_PRECO,
} from "./textos";

/*
  O preço da ação no período da nota (pedido do dono, 10/12/2026: "gráficos
  mostrando o histórico de preço"): uma linha só, o fechamento de cada dia (30
  dias, 3 meses) ou de cada semana (1 ano em diante), terminando no preço de
  agora. As linhas tracejadas são a mínima e a máxima dos campos — as que a
  nota usa no pilar "desconto" —, então o gráfico mostra onde o preço de hoje
  está na faixa.

  Skill de dataviz: série única em chart-1 (validado contra o card nos dois
  temas), linha de 2px, sem área (o eixo não começa no zero, e área sobre eixo
  cortado finge tamanho), grade em fio, um eixo só com números redondos
  (`marcasEntre`), sem legenda (uma série; o título diz o que é). A régua
  vertical acha o ponto mais perto do ponteiro; setas do teclado andam de
  ponto em ponto e o leitor de tela ouve a data e o preço. "Ver em tabela" é o
  gêmeo acessível (com no máximo TABELA_MAXIMA linhas: a série inteira tem
  mais de mil semanas). As frases moram em textos.ts.
*/

const ALTURA = 208;
const TABELA_MAXIMA = 60;

interface GraficoPrecoProps {
  pontos: PontoDoPreco[];
  periodo: PeriodoDoPreco;
  /** o começo da série no "tudo" ("AAAA-MM-DD"), pro título dizer "desde 2000" */
  desde: string | null;
  /** a mínima e a máxima dos campos (as da nota); vazias, sem as linhas */
  minima?: number;
  maxima?: number;
  className?: string;
}

/** os índices da tabela: no máximo `maximo`, do mais novo pro mais antigo, sempre com o último */
function linhasDaTabela(n: number, maximo: number): number[] {
  const passo = Math.max(1, Math.ceil(n / maximo));
  const indices: number[] = [];
  for (let i = n - 1; i >= 0; i -= passo) indices.push(i);
  return indices;
}

export function GraficoPreco({
  pontos,
  periodo,
  desde,
  minima,
  maxima,
  className,
}: GraficoPrecoProps) {
  const [area, largura] = useLargura<HTMLDivElement>();
  const [ativo, setAtivo] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  const idTabela = useId();
  const idLeitura = useId();
  const idNota = useId();
  const n = pontos.length;
  if (n < 2) return null;

  // a faixa da nota só entra se fizer sentido (positiva, mínima ≤ máxima)
  const faixa =
    minima !== undefined &&
    maxima !== undefined &&
    minima > 0 &&
    maxima >= minima
      ? { minima, maxima }
      : null;
  let menor = Infinity;
  let maior = -Infinity;
  for (const [, v] of pontos) {
    menor = Math.min(menor, v);
    maior = Math.max(maior, v);
  }
  if (faixa) {
    menor = Math.min(menor, faixa.minima);
    maior = Math.max(maior, faixa.maxima);
  }
  const marcas = marcasEntre(menor, maior);
  const base = marcas[0]!;
  const topo = marcas[marcas.length - 1]!;
  const altura = (v: number) =>
    topo > base ? ((v - base) / (topo - base)) * 100 : 50;

  const x = (i: number) => (i / (n - 1)) * largura;
  const y = (v: number) => ALTURA - (altura(v) / 100) * ALTURA;
  let linha = "";
  for (let i = 0; i < n; i++)
    linha += `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(pontos[i]![1]).toFixed(1)}`;

  const rotulos = indicesDoEixo(n, largura < 480 ? 4 : 6);
  const primeiro = pontos[0]!;
  const ultimo = pontos[n - 1]!;
  const destaque = ativo === null ? null : pontos[ativo]!;
  const titulo = TEXTO_DO_GRAFICO_DE_PRECO.titulo(periodo, desde);
  const frase = fraseDoPreco(primeiro[1], ultimo[1], periodo, desde);
  // "Mín." e "Máx." colados demais (faixa estreita no eixo) dividiriam a mesma linha: só a máxima ganha nome
  const faixaApertada = faixa
    ? altura(faixa.maxima) - altura(faixa.minima) < 12
    : false;

  function indiceDoPonteiro(evento: PointerEvent<HTMLDivElement>): number {
    const caixa = evento.currentTarget.getBoundingClientRect();
    const fracao =
      caixa.width > 0 ? (evento.clientX - caixa.left) / caixa.width : 1;
    return Math.min(n - 1, Math.max(0, Math.round(fracao * (n - 1))));
  }

  function teclado(evento: KeyboardEvent<HTMLDivElement>) {
    const atual = ativo ?? n - 1;
    // PageUp/PageDown pulam um décimo da série: mil semanas uma a uma não dá
    const salto = Math.max(1, Math.round(n / 10));
    const proximo =
      evento.key === "ArrowLeft"
        ? atual - 1
        : evento.key === "ArrowRight"
          ? atual + 1
          : evento.key === "PageUp"
            ? atual - salto
            : evento.key === "PageDown"
              ? atual + salto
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
    <figure
      className={cn("min-w-0 rounded-2xl border bg-card p-4 sm:p-5", className)}
    >
      <figcaption className="grid gap-1">
        <span className="font-extrabold tracking-tight">{titulo}</span>
        <span className="text-sm text-pretty text-ink-2 tnum">{frase}</span>
      </figcaption>

      {/* pt-3: o número do topo do eixo fica meio acima da área (está centrado na linha) */}
      <div className="mt-4 grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-3 pt-3">
        <div aria-hidden="true" className="relative" style={{ height: ALTURA }}>
          {marcas.map((m) => (
            <span
              key={m}
              className="absolute right-0 translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground tnum"
              style={{ bottom: `${altura(m)}%` }}
            >
              {precoEmReais(m)}
            </span>
          ))}
        </div>

        <div
          ref={area}
          role="group"
          aria-roledescription="gráfico"
          aria-label={`${titulo}. ${frase} Use as setas pra ver cada ponto.`}
          aria-describedby={`${idLeitura} ${idNota}`}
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
              className="absolute inset-x-0 h-px bg-border/70"
              style={{ bottom: `${altura(m)}%` }}
            />
          ))}

          {/* a faixa da nota: tracejado recessivo, o nome escrito na ponta (texto em tinta de texto) */}
          {faixa &&
            (
              [
                ["Máx.", faixa.maxima, false],
                ["Mín.", faixa.minima, faixaApertada],
              ] as const
            ).map(([nome, valor, semNome]) => (
              <div
                key={nome}
                aria-hidden="true"
                className="absolute inset-x-0"
                style={{ bottom: `${altura(valor)}%` }}
              >
                <span className="absolute inset-x-0 border-t border-dashed border-border-strong" />
                {!semNome && (
                  <span
                    className={cn(
                      "absolute right-0 rounded bg-card/85 px-1 text-[0.6875rem] leading-4 font-bold whitespace-nowrap text-ink-2 tnum",
                      nome === "Máx." ? "bottom-0.5" : "top-0.5",
                    )}
                  >
                    {nome} {precoEmReais(valor)}
                  </span>
                )}
              </div>
            ))}

          {largura > 0 && (
            <svg
              aria-hidden="true"
              width={largura}
              height={ALTURA}
              className="absolute inset-0 overflow-visible"
            >
              {/* a chave remonta o desenho quando o período muda: a linha se desenha de novo */}
              <path
                key={`${periodo}-${primeiro[0]}-${n}`}
                d={linha}
                pathLength={1}
                className="traco-desenha fill-none stroke-chart-1"
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {destaque && ativo !== null ? (
                <>
                  <line
                    x1={x(ativo)}
                    x2={x(ativo)}
                    y1={0}
                    y2={ALTURA}
                    className="stroke-border-strong"
                    strokeWidth={1}
                  />
                  <circle
                    cx={x(ativo)}
                    cy={y(destaque[1])}
                    r={5}
                    className="fill-chart-1 stroke-card"
                    strokeWidth={2}
                  />
                </>
              ) : (
                <circle
                  cx={x(n - 1)}
                  cy={y(ultimo[1])}
                  r={4.5}
                  className="fill-chart-1 stroke-card"
                  strokeWidth={2}
                />
              )}
            </svg>
          )}

          {destaque && ativo !== null && largura > 0 && (
            <CaixaDaDica
              className="min-w-36"
              style={{
                left: x(ativo),
                transform: deslocamentoDaDica(ativo / (n - 1)),
              }}
            >
              <p className="text-xs text-muted-foreground">
                {dataDoPonto(destaque[0], periodo, ativo === n - 1)}
              </p>
              <p className="mt-1 font-extrabold tnum">
                {precoEmReais(destaque[1])}
              </p>
            </CaixaDaDica>
          )}
        </div>

        <span aria-hidden="true" />
        <div aria-hidden="true" className="relative h-6 pt-2">
          {pontos.map(([dia], i) =>
            rotulos.has(i) ? (
              <span
                key={dia}
                className="absolute text-xs whitespace-nowrap text-muted-foreground tnum"
                style={{
                  left: x(i),
                  transform:
                    i === 0
                      ? "none"
                      : i === n - 1
                        ? "translateX(-100%)"
                        : "translateX(-50%)",
                }}
              >
                {rotuloDoEixoDoPreco(dia, periodo)}
              </span>
            ) : null,
          )}
        </div>
      </div>

      {/* o que a régua mostra, pro leitor de tela (as setas mudam o ponto) */}
      <p id={idLeitura} aria-live="polite" className="sr-only">
        {destaque && ativo !== null
          ? `${dataDoPonto(destaque[0], periodo, ativo === n - 1)}: ${precoEmReais(destaque[1])}.`
          : ""}
      </p>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <p
          id={idNota}
          className="min-w-0 flex-1 basis-64 text-xs leading-relaxed text-pretty text-muted-foreground"
        >
          {TEXTO_DO_GRAFICO_DE_PRECO.nota(periodo)}{" "}
          {faixa ? TEXTO_DO_GRAFICO_DE_PRECO.faixa : ""}
        </p>
        <BotaoTabela
          aberta={tabela}
          onClick={() => setTabela((t) => !t)}
          controla={idTabela}
        />
      </div>
      {tabela && (
        <div
          id={idTabela}
          className="enter-up mt-2 max-h-80 overflow-y-auto rounded-xl border"
        >
          <table className="w-full text-sm">
            <caption className="sr-only">{titulo}</caption>
            <thead className="sticky top-0 bg-card text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-bold">
                  Data
                </th>
                <th scope="col" className="px-3 py-2 text-right font-bold">
                  Preço
                </th>
              </tr>
            </thead>
            <tbody className="tnum">
              {linhasDaTabela(n, TABELA_MAXIMA).map((i) => (
                <tr key={pontos[i]![0]} className="border-t">
                  <th scope="row" className="px-3 py-2 text-left font-semibold">
                    {dataDoPonto(pontos[i]![0], periodo, i === n - 1)}
                  </th>
                  <td className="px-3 py-2 text-right">
                    {precoEmReais(pontos[i]![1])}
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
