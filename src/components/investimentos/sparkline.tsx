"use client";

import { formatarMes, type MesDaCarteira } from "@/domain";
import { formatBRL } from "@/lib/format";
import { useLargura } from "./grafico-comum";

/*
  A tendência do patrimônio dentro do cartão do topo (o "stat tile" com
  tendência da skill de dataviz): a linha dos últimos meses, sem eixo, com a
  bolinha no mês de hoje. Só dá a forma — os números estão no cartão, e o
  gráfico de evolução (com dica, teclado e tabela) está logo abaixo. Por isso
  o leitor de tela ouve uma frase só.
*/

const ALTURA = 64;

export function Sparkline({ meses }: { meses: MesDaCarteira[] }) {
  const [area, largura] = useLargura<HTMLDivElement>();
  const n = meses.length;
  const valores = meses.map((m) => m.patrimonio);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  // A faixa da escala é no mínimo 10% do maior valor: esticar mínimo e máximo até as
  // bordas transformava uma queda de 0,2% num penhasco. Sobrando folga, a linha fica no meio.
  const faixa = Math.max(max - min, max * 0.1, 1);
  const base = min - (faixa - (max - min)) / 2;
  const x = (i: number) => (n <= 1 ? largura / 2 : (i / (n - 1)) * (largura - 8) + 4);
  const y = (v: number) => ALTURA - 6 - ((v - base) / faixa) * (ALTURA - 12);
  const linha = meses.map((m, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(m.patrimonio).toFixed(1)}`).join(" ");
  const preenchimento = `${linha} L${x(n - 1).toFixed(1)},${ALTURA} L${x(0).toFixed(1)},${ALTURA} Z`;
  const primeiro = meses[0];
  const ultimo = meses[n - 1];
  const rotulo =
    primeiro && ultimo
      ? `O patrimônio foi de ${formatBRL(primeiro.patrimonio)} em ${formatarMes(primeiro.mes, { anoCompleto: true })} a ${formatBRL(ultimo.patrimonio)} agora.`
      : "";

  return (
    <div ref={area} role="img" aria-label={rotulo} className="relative w-full" style={{ height: ALTURA }}>
      {largura > 0 && n >= 2 && (
        <svg aria-hidden="true" width={largura} height={ALTURA} className="absolute inset-0 overflow-visible">
          <path d={preenchimento} className="area-surge fill-chart-1/10" />
          <path d={linha} pathLength={1} className="traco-desenha fill-none stroke-chart-1" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(n - 1)} cy={y(ultimo!.patrimonio)} r={4.5} className="fill-chart-1 stroke-card" strokeWidth={2} />
        </svg>
      )}
    </div>
  );
}
