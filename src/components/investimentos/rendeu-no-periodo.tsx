import { staggerStyle } from "@/components/motion/stagger";
import { formatBRL } from "@/lib/format";
import { Variacao } from "./resumo-carteira";
import type { JanelaDoPeriodo } from "./filtros";

/*
  O quanto a carteira rendeu no período escolhido, em cima dos gráficos mês a
  mês: o ganho (dinheiro que a pessoa pôs não conta como ganho) e, do lado, o
  que entrou e o que saiu — é o que explica a diferença entre o "valia" e o
  "vale". A % é sobre o que estava lá no começo mais o que entrou (filtros.ts).
*/

export function RendeuNoPeriodo({ janela, periodo }: { janela: JanelaDoPeriodo; periodo: string }) {
  const itens = [
    { rotulo: "Valia no começo", valor: formatBRL(janela.inicial) },
    { rotulo: "Entrou", valor: formatBRL(janela.aportes) },
    ...(janela.resgates > 0 ? [{ rotulo: "Saiu", valor: formatBRL(janela.resgates) }] : []),
    ...(janela.proventos > 0 ? [{ rotulo: "Proventos", valor: formatBRL(janela.proventos) }] : []),
  ];
  return (
    <div className="grid gap-4 rounded-3xl border bg-card p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-8 sm:p-6">
      <div className="grid gap-1.5">
        <p className="eyebrow">Rendeu {periodo}</p>
        <Variacao valor={janela.rendeu} fracao={janela.rendeuPct} className="justify-self-start px-4 py-1.5 text-lg" />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:justify-end sm:gap-x-8">
        {itens.map((item, i) => (
          <div key={item.rotulo} className="rise-in min-w-0" style={staggerStyle(i + 1)}>
            <dt className="text-xs text-muted-foreground">{item.rotulo}</dt>
            <dd className="font-extrabold tracking-tight tnum">{item.valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
