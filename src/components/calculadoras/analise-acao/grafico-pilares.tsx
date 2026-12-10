import { cn } from "@/lib/utils";
import type { ResultadoAnalise } from "./nota";
import { detalheDaSaude, detalheDoPL, detalheDoROE, NOME_DO_PILAR } from "./textos";

/*
  A nota de cada pilar (0 a 25), em barras.

  Skill de dataviz: são quatro razões, cada uma contra o próprio máximo, então
  a forma é uma lista de medidores (nome, número e barra por linha, barras
  alinhadas), não um gráfico de colunas. Uma cor só (chart-1 sobre o trilho),
  sem legenda: o nome está em cada linha. O número vem escrito ("18 de 25"),
  então a lista já é a tabela: o leitor de tela lê o texto, e a barra é
  aria-hidden. A barra usa a conta exata; o número, o inteiro que soma a nota.
*/

export function GraficoPilares({ resultado, className }: { resultado: ResultadoAnalise; className?: string }) {
  return (
    <div className={cn("grid min-w-0 gap-4", className)}>
      <h3 id="aa-pilares-titulo" className="eyebrow">
        Nota de cada pilar
      </h3>
      <ul aria-labelledby="aa-pilares-titulo" className="grid gap-4">
        {resultado.pilares.map((p) => (
          <li key={p.chave} className="grid min-w-0 gap-1.5">
            <div className="flex min-w-0 items-baseline justify-between gap-3">
              <span className="min-w-0 font-bold">{NOME_DO_PILAR[p.chave]}</span>
              <span className="shrink-0 text-sm text-ink-2 tnum">
                <span className="text-base font-extrabold text-foreground">{p.pontosNaTela}</span> de {p.maximo}
              </span>
            </div>
            <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-track">
              <div
                className="h-full rounded-full bg-chart-1 transition-[width] duration-(--duration-slow) ease-out-expo motion-reduce:transition-none"
                style={{ width: `${(p.pontos / p.maximo) * 100}%` }}
              />
            </div>
            {p.chave === "preco" && detalheDoPL(resultado) && (
              <p className="text-xs text-pretty text-ink-2 tnum">{detalheDoPL(resultado)}</p>
            )}
            {p.chave === "eficiencia" && (
              <p className="text-xs text-pretty text-ink-2 tnum">{detalheDoROE(resultado.regua)}</p>
            )}
            {p.chave === "saude" && <p className="text-xs text-pretty text-ink-2 tnum">{detalheDaSaude(resultado)}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
