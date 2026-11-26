import { CountUp } from "@/components/motion/count-up";
import { staggerStyle } from "@/components/motion/stagger";
import { formatarData, formatarMes, type MesDaCarteira, type ResumoCarteira } from "@/domain";
import { formatBRL, formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Sparkline } from "./sparkline";

/*
  O topo da carteira: o número que importa (quanto tudo vale hoje), com o
  ganho sobre o que está aplicado logo ao lado, e quatro números de apoio. O
  número grande usa algarismos proporcionais (tnum só onde números se alinham
  em coluna); ganho e perda dizem o sinal por extenso, nunca só pela cor.
*/

/** "+R$ 3.120" / "−R$ 210" */
function sinalizado(valor: number): string {
  const r = Math.round(valor);
  if (r === 0) return formatBRL(0);
  return `${r > 0 ? "+" : "−"}${formatBRL(Math.abs(r))}`;
}

/** "+6,9%" / "−1,2%" */
function pctSinalizado(fracao: number): string {
  const casas = Math.abs(fracao) < 0.1 ? 1 : 0;
  const texto = formatPct(Math.abs(fracao), casas);
  if (texto === formatPct(0, casas)) return texto;
  return `${fracao > 0 ? "+" : "−"}${texto}`;
}

/** "62%"; abaixo de 1%, "menos de 1%" (um "0%" ao lado de um valor confunde) */
function pctDoTodo(fracao: number): string {
  return fracao > 0 && fracao < 0.005 ? "menos de 1%" : formatPct(fracao);
}

function tom(valor: number) {
  const r = Math.round(valor);
  return r > 0 ? "ganho" : r < 0 ? "perda" : "neutro";
}

export function Variacao({ valor, fracao, className }: { valor: number; fracao: number | null; className?: string }) {
  const t = tom(valor);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold tnum",
        t === "ganho" && "bg-accent text-accent-foreground",
        t === "perda" && "bg-warn-soft text-warn",
        t === "neutro" && "bg-muted text-ink-2",
        className,
      )}
    >
      {sinalizado(valor)}
      {fracao !== null && <span className="font-semibold opacity-80">({pctSinalizado(fracao)})</span>}
    </span>
  );
}

function Numero({ rotulo, valor, nota, tom: t, i }: { rotulo: string; valor: string; nota: string; tom?: "ganho" | "perda" | "neutro"; i: number }) {
  return (
    <div className="rise-in min-w-0" style={staggerStyle(i)}>
      <dt className="eyebrow">{rotulo}</dt>
      <dd className={cn("mt-1 text-xl font-extrabold tracking-tight sm:text-2xl", t === "perda" && "text-warn", t === "ganho" && "text-primary")}>
        {valor}
      </dd>
      <dd className="mt-0.5 text-xs text-pretty text-muted-foreground">{nota}</dd>
    </div>
  );
}

export function ResumoDaCarteira({
  resumo,
  meses,
  proventos,
  recorte,
}: {
  resumo: ResumoCarteira;
  /** os meses do período escolhido (a tendência) */
  meses: MesDaCarteira[];
  /** os proventos do período escolhido, e o período por extenso ("nos últimos 12 meses") */
  proventos: { valor: number; periodo: string };
  /** com filtro de tipo: quais tipos e quanto eles são do patrimônio inteiro */
  recorte: { tipos: string; fracao: number } | null;
}) {
  const quantos = resumo.ativos === 1 ? "1 investimento" : `${resumo.ativos} investimentos`;
  return (
    // content-between: ao lado da divisão (mais alta), o número fica em cima e os de apoio embaixo
    <section aria-labelledby="patrimonio-titulo" className="surface-hero grid content-between gap-6 rounded-3xl border p-5 sm:p-7">
      <div className="grid gap-2">
        <h2 id="patrimonio-titulo" className="eyebrow">
          {recorte ? "Patrimônio filtrado hoje" : "Seu patrimônio hoje"}
        </h2>
        {recorte && (
          <p className="text-sm font-bold text-pretty text-ink-2">
            Só {recorte.tipos} · {pctDoTodo(recorte.fracao)} do seu patrimônio
          </p>
        )}
        <p className="number-glow text-5xl leading-none font-extrabold tracking-tight sm:text-6xl lg:text-5xl">
          <CountUp value={resumo.patrimonio} />
        </p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
          <Variacao valor={resumo.variacao} fracao={resumo.variacaoPct} />
          <span>sobre o que está aplicado</span>
        </p>
        <p className="text-sm text-pretty text-muted-foreground">
          {quantos} · {formatarData(resumo.hoje)}
        </p>
      </div>

      {meses.length >= 2 && (
        <div className="grid gap-1">
          <Sparkline meses={meses} />
          <p className="flex justify-between text-xs text-muted-foreground tnum">
            <span>{formatarMes(meses[0]!.mes)}</span>
            <span>hoje</span>
          </p>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-t pt-5 sm:grid-cols-4 lg:grid-cols-2">
        <Numero i={1} rotulo="Aplicado" valor={formatBRL(resumo.aplicado)} nota="o custo do que você tem hoje" />
        <Numero
          i={2}
          rotulo="Ganho total"
          valor={sinalizado(resumo.resultado)}
          tom={tom(resumo.resultado)}
          nota="valorização, vendas e proventos"
        />
        <Numero i={3} rotulo="Proventos" valor={formatBRL(proventos.valor)} nota={proventos.periodo} />
        <Numero
          i={4}
          rotulo="Retorno"
          valor={resumo.retornoPct === null ? "—" : pctSinalizado(resumo.retornoPct)}
          tom={resumo.retornoPct === null ? undefined : tom(resumo.retornoPct * 1000)}
          nota="sobre tudo o que você já aplicou"
        />
      </dl>
    </section>
  );
}
