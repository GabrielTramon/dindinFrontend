"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { staggerStyle } from "@/components/motion/stagger";
import { IconButton } from "@/components/ui/icon-button";
import { Segmented } from "@/components/ui/segmented";
import { balancoDoPeriodo, formatarData, type Indices, type Investimento, type MesDaCarteira } from "@/domain";
import { formatBRL, formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  OPCOES_DE_AGRUPAMENTO,
  OPCOES_DE_ESCALA,
  chaveAoTrocarDeEscala,
  chavesDoBalanco,
  linhasPorInvestimento,
  linhasPorTipo,
  periodoDoBalanco,
  primeiroMesDaCarteira,
  resultadoPorMes,
  separarGanhosEPerdas,
  type Agrupamento,
  type Escala,
  type LinhaDoBalanco,
} from "./balanco";
import { GraficoResultadoMensal } from "./grafico-resultado-mensal";

/*
  "Balanço do período" (pedido do dono, 27/11/2026): escolhe mês, semestre ou
  ano, anda de um período pro outro, e vê:
  - com quanto começou e com quanto terminou, e a ponte entre os dois (o que
    aplicou, o que resgatou, o quanto valorizou) — a conta fecha na tela;
  - o lucro ou o prejuízo do período, com a %;
  - onde ganhou e onde perdeu, por investimento ou por tipo;
  - no semestre e no ano, o resultado de cada mês (um toque leva pro mês).
  Respeita o filtro de tipo da página (recebe os investimentos já filtrados).
  O período escolhido não fica gravado, como os outros filtros.
*/

/** "+R$ 350" / "−R$ 120" / "R$ 0" */
function sinalizado(valor: number): string {
  const r = Math.round(valor);
  if (r === 0) return formatBRL(0);
  return `${r > 0 ? "+" : "−"}${formatBRL(Math.abs(r))}`;
}

/** "+3,2%" / "−1,1%" */
function pctSinalizado(fracao: number): string {
  const casas = Math.abs(fracao) < 0.1 ? 1 : 0;
  const texto = formatPct(Math.abs(fracao), casas);
  if (texto === formatPct(0, casas)) return texto;
  return `${fracao > 0 ? "+" : "−"}${texto}`;
}

/** completa a % do resultado: "+2,2% no mês" */
const NO_PERIODO: Record<Escala, string> = { mes: "no mês", semestre: "no semestre", ano: "no ano" };

/** quantas linhas cada lista mostra antes do "Ver todos" */
const VISIVEIS = 5;

export function BalancoDoPeriodo({
  investimentos,
  evolucao,
  indices,
  hoje,
  onAbrir,
}: {
  /** os investimentos do recorte (filtro de tipo) */
  investimentos: readonly Investimento[];
  /** a evolução mês a mês do mesmo recorte */
  evolucao: readonly MesDaCarteira[];
  indices: Indices;
  hoje: string;
  onAbrir: (investimentoId: string) => void;
}) {
  const [escala, setEscala] = useState<Escala>("mes");
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [agrupamento, setAgrupamento] = useState<Agrupamento>("investimento");

  const chaves = useMemo(() => chavesDoBalanco(escala, primeiroMesDaCarteira(evolucao), hoje), [escala, evolucao, hoje]);
  // sem escolha (ou com uma que o filtro tirou do alcance), o período de hoje
  const chave = escolhida !== null && chaves.includes(escolhida) ? escolhida : chaves[chaves.length - 1]!;
  const posicao = chaves.indexOf(chave);
  const periodo = useMemo(() => periodoDoBalanco(escala, chave, hoje), [escala, chave, hoje]);
  const balanco = useMemo(() => balancoDoPeriodo(investimentos, periodo.de, periodo.ate, indices), [investimentos, periodo, indices]);
  const linhas = agrupamento === "tipo" ? linhasPorTipo(balanco) : linhasPorInvestimento(balanco);
  const gp = separarGanhosEPerdas(linhas);
  const porMes = useMemo(() => (escala === "mes" ? null : resultadoPorMes(evolucao, periodo.meses)), [escala, evolucao, periodo]);
  const semPreco = balanco.itens.filter((i) => i.semPrecoNovo).length;
  const maior = Math.max(1, ...linhas.map((l) => Math.abs(l.resultado)));

  /* A ponte em reais inteiros, montada pra fechar NA TELA: começou + aplicou −
     resgatou ± valorizou = terminou, e lucro = valorização + proventos (cada
     número arredondado sozinho podia errar R$ 1 na soma). */
  const comecou = Math.round(balanco.inicial);
  const aplicou = Math.round(balanco.aportes);
  const resgatou = Math.round(balanco.resgates);
  const terminou = Math.round(balanco.final);
  const proventos = Math.round(balanco.proventos);
  const valorizou = terminou - comecou - aplicou + resgatou;
  const lucro = valorizou + proventos;
  const tom = lucro > 0 ? "lucro" : lucro < 0 ? "prejuizo" : "zero";

  function trocarEscala(nova: Escala) {
    setEscolhida(chaveAoTrocarDeEscala(periodo, nova));
    setEscala(nova);
  }

  function abrirMes(mes: string) {
    setEscala("mes");
    setEscolhida(mes);
  }

  const ir = (passo: number) => setEscolhida(chaves[Math.min(chaves.length - 1, Math.max(0, posicao + passo))]!);
  const quando = periodo.emAndamento ? `de ${formatarData(periodo.de)} até hoje, ${formatarData(periodo.ate)}` : `de ${formatarData(periodo.de)} a ${formatarData(periodo.ate)}`;
  const unidade = agrupamento === "tipo" ? ["tipo", "tipos"] : ["investimento", "investimentos"];
  const emQuantos = (n: number) => `em ${n} ${n === 1 ? unidade[0] : unidade[1]}`;

  return (
    <section aria-labelledby="balanco-titulo" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-0.5">
          <h2 id="balanco-titulo" className="text-2xl font-extrabold tracking-tight">
            Balanço do período
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">Com quanto começou, com quanto terminou e onde ganhou ou perdeu.</p>
        </div>
        <Segmented name="balanco-escala" label="Ver o balanço por" options={OPCOES_DE_ESCALA} value={escala} onChange={trocarEscala} size="sm" />
      </div>

      <div className="grid gap-6 rounded-3xl border bg-card p-5 sm:p-6">
        {/* o período: anterior · nome · próximo */}
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-muted/60 p-1">
          <IconButton
            label="Período anterior"
            icon={ChevronLeft}
            onClick={() => ir(-1)}
            disabled={posicao <= 0}
            className="disabled:pointer-events-none disabled:opacity-35"
          />
          <div className="grid min-w-0 text-center" aria-live="polite">
            <p className="truncate text-lg font-extrabold tracking-tight first-letter:uppercase">{periodo.nome}</p>
            <p className="truncate text-xs text-muted-foreground">{quando}</p>
          </div>
          <IconButton
            label="Próximo período"
            icon={ChevronRight}
            onClick={() => ir(1)}
            disabled={posicao >= chaves.length - 1}
            className="disabled:pointer-events-none disabled:opacity-35"
          />
        </div>

        {balanco.itens.length === 0 ? (
          <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-pretty text-muted-foreground">
            Nenhum investimento nesse período. Escolha outro, ou registre uma operação com a data dele.
          </p>
        ) : (
          <div key={`${escala}-${chave}`} className="enter-up grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
            {/* o resultado e a ponte */}
            <div className="grid content-start gap-4">
              <div className="grid gap-1">
                <p className="eyebrow">{tom === "lucro" ? "Lucro no período" : tom === "prejuizo" ? "Prejuízo no período" : "Nem lucro nem prejuízo"}</p>
                <p
                  className={cn(
                    "text-4xl leading-none font-extrabold tracking-tight sm:text-5xl lg:text-4xl",
                    tom === "lucro" && "text-primary",
                    tom === "prejuizo" && "text-warn",
                  )}
                >
                  {sinalizado(lucro)}
                </p>
                {balanco.resultadoPct !== null && lucro !== 0 && (
                  <p className="text-sm text-pretty text-ink-2">
                    <span className="font-bold tnum">{pctSinalizado(balanco.resultadoPct)}</span> {NO_PERIODO[escala]}
                  </p>
                )}
              </div>

              <dl className="grid rounded-2xl border tnum">
                <Ponte i={1} rotulo="Começou com" nota={`em ${formatarData(balanco.diaInicial)}`} valor={formatBRL(comecou)} />
                {aplicou > 0 && <Ponte i={2} sinal="+" rotulo="Você aplicou" nota="não conta como lucro" valor={formatBRL(aplicou)} />}
                {resgatou > 0 && <Ponte i={3} sinal="−" rotulo="Você resgatou" nota="não conta como prejuízo" valor={formatBRL(resgatou)} />}
                <Ponte
                  i={4}
                  sinal={valorizou < 0 ? "−" : "+"}
                  rotulo={valorizou < 0 ? "Desvalorizou" : "Valorizou"}
                  valor={formatBRL(Math.abs(valorizou))}
                  tom={valorizou > 0 ? "lucro" : valorizou < 0 ? "prejuizo" : undefined}
                />
                <Ponte i={5} sinal="=" rotulo="Terminou com" nota={`em ${formatarData(balanco.ate)}`} valor={formatBRL(terminou)} forte />
                {proventos > 0 && (
                  <Ponte i={6} sinal="+" rotulo="Proventos" nota="caíram na sua conta, fora da carteira" valor={formatBRL(proventos)} tom="lucro" />
                )}
              </dl>
              <p className="text-xs text-pretty text-muted-foreground">
                {proventos > 0 ? "Lucro = o quanto valorizou + os proventos." : "Lucro = o quanto valorizou."} O dinheiro que você pôs ou tirou
                não entra na conta. A % é sobre o que estava lá no começo mais o que entrou.
              </p>
            </div>

            {/* onde ganhou, onde perdeu */}
            <div className="grid content-start gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-extrabold tracking-tight">Onde ganhou e onde perdeu</h3>
                <Segmented
                  name="balanco-agrupar"
                  label="Mostrar"
                  options={OPCOES_DE_AGRUPAMENTO}
                  value={agrupamento}
                  onChange={setAgrupamento}
                  size="sm"
                />
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <Lista
                  key={`ganhos-${agrupamento}`}
                  titulo={gp.ganhos.length > 0 ? `Lucro de ${formatBRL(gp.totalGanhos)}` : "Lucro"}
                  subtitulo={gp.ganhos.length > 0 ? emQuantos(gp.ganhos.length) : undefined}
                  linhas={gp.ganhos}
                  tom="lucro"
                  maior={maior}
                  vazio="Nada deu lucro nesse período."
                  onAbrir={onAbrir}
                />
                <Lista
                  key={`perdas-${agrupamento}`}
                  titulo={gp.perdas.length > 0 ? `Prejuízo de ${formatBRL(-gp.totalPerdas)}` : "Prejuízo"}
                  subtitulo={gp.perdas.length > 0 ? emQuantos(gp.perdas.length) : undefined}
                  linhas={gp.perdas}
                  tom="prejuizo"
                  maior={maior}
                  vazio="Nada deu prejuízo nesse período."
                  onAbrir={onAbrir}
                />
              </div>
              {gp.zeradas.length > 0 && (
                <p className="text-sm text-pretty text-muted-foreground">
                  {gp.zeradas.length === 1 ? `${gp.zeradas[0]!.nome} ficou` : `${gp.zeradas.length} ${unidade[1]} ficaram`} sem lucro nem
                  prejuízo.
                </p>
              )}
              {semPreco > 0 && (
                <p className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-pretty text-warn">
                  <strong className="font-bold">
                    {semPreco === 1 ? "1 investimento está" : `${semPreco} investimentos estão`} sem preço ou saldo novo nesse período.
                  </strong>{" "}
                  O resultado {semPreco === 1 ? "dele" : "deles"} só conta proventos e vendas: atualize o preço pra ver o de verdade.
                </p>
              )}
            </div>
          </div>
        )}

        {porMes && balanco.itens.length > 0 && (
          <div className="grid gap-1 border-t pt-5">
            <h3 className="text-lg font-extrabold tracking-tight">Mês a mês</h3>
            <p className="mb-1 text-sm text-pretty text-muted-foreground">
              O lucro ou o prejuízo de cada mês {escala === "ano" ? "do ano" : "do semestre"}. Escolha um mês pra ver o balanço dele.
            </p>
            <GraficoResultadoMensal meses={porMes} onAbrirMes={abrirMes} />
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- peças ---------- */

function Ponte({
  rotulo,
  valor,
  nota,
  sinal,
  tom,
  forte,
  i,
}: {
  rotulo: string;
  valor: string;
  nota?: string;
  /** "+", "−", "=": a conta escrita do lado */
  sinal?: string;
  tom?: "lucro" | "prejuizo";
  /** o "terminou com": fecha a conta, com um fio em cima */
  forte?: boolean;
  i: number;
}) {
  return (
    <div
      className={cn("rise-in grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2 px-4 py-2.5", forte && "border-t-2 border-border-strong", i > 1 && !forte && "border-t")}
      style={staggerStyle(i)}
    >
      <span aria-hidden="true" className="font-extrabold text-muted-foreground">
        {sinal ?? ""}
      </span>
      <dt className="min-w-0">
        <span className={cn("block text-sm", forte ? "font-extrabold" : "font-semibold")}>{rotulo}</span>
        {nota && <span className="block text-xs text-muted-foreground">{nota}</span>}
      </dt>
      <dd className={cn("text-right font-extrabold", forte && "text-lg", tom === "lucro" && "text-primary", tom === "prejuizo" && "text-warn")}>
        {sinal === "−" || sinal === "+" ? <span className="sr-only">{sinal === "+" ? "mais " : "menos "}</span> : null}
        {valor}
      </dd>
    </div>
  );
}

function Lista({
  titulo,
  subtitulo,
  linhas,
  tom,
  maior,
  vazio,
  onAbrir,
}: {
  titulo: string;
  subtitulo?: string;
  linhas: LinhaDoBalanco[];
  tom: "lucro" | "prejuizo";
  /** o maior resultado (em módulo) das duas listas: as barras comparam entre si */
  maior: number;
  vazio: string;
  onAbrir: (investimentoId: string) => void;
}) {
  const [todas, setTodas] = useState(false);
  const visiveis = todas ? linhas : linhas.slice(0, VISIVEIS);
  return (
    <div className="grid content-start gap-2">
      <div>
        <p className={cn("font-extrabold tracking-tight", tom === "lucro" ? "text-primary" : "text-warn")}>{titulo}</p>
        {subtitulo && <p className="text-xs text-muted-foreground">{subtitulo}</p>}
      </div>
      {linhas.length === 0 ? (
        <p className="rounded-xl bg-muted px-3 py-4 text-sm text-pretty text-muted-foreground">{vazio}</p>
      ) : (
        <ul className="grid gap-1">
          {visiveis.map((l, i) => (
            <li key={l.chave} className="enter-up" style={staggerStyle(Math.min(i, 10))}>
              <LinhaDaLista linha={l} tom={tom} maior={maior} onAbrir={onAbrir} />
            </li>
          ))}
        </ul>
      )}
      {linhas.length > VISIVEIS && (
        <button
          type="button"
          onClick={() => setTodas((t) => !t)}
          aria-expanded={todas}
          className="press inline-flex min-h-11 items-center justify-self-start rounded-full px-3 text-sm font-bold text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
        >
          {todas ? "Mostrar menos" : `Ver todos os ${linhas.length}`}
        </button>
      )}
    </div>
  );
}

function LinhaDaLista({
  linha,
  tom,
  maior,
  onAbrir,
}: {
  linha: LinhaDoBalanco;
  tom: "lucro" | "prejuizo";
  maior: number;
  onAbrir: (investimentoId: string) => void;
}) {
  const largura = Math.max(2, (Math.abs(linha.resultado) / maior) * 100);
  const conteudo = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate font-bold">{linha.nome}</span>
        <span className="shrink-0 font-extrabold tnum">{sinalizado(linha.resultado)}</span>
      </span>
      <span className="flex items-center gap-2" aria-hidden="true">
        <span className="h-2 min-w-0 flex-1">
          <span
            className={cn("grow-in-x block h-full rounded-r-[4px]", tom === "lucro" ? "bg-chart-lucro" : "bg-chart-prejuizo")}
            style={{ width: `${largura}%` }}
          />
        </span>
        <span className="w-14 shrink-0 text-right text-xs text-muted-foreground tnum">
          {linha.resultadoPct === null ? "" : pctSinalizado(linha.resultadoPct)}
        </span>
      </span>
      <span className="truncate text-xs text-muted-foreground">
        {linha.detalhe}
        {linha.semPrecoNovo > 0 && " · sem preço novo"}
      </span>
      {linha.resultadoPct !== null && <span className="sr-only">{`, ${pctSinalizado(linha.resultadoPct)}`}</span>}
    </>
  );
  const classes = "grid w-full gap-1 rounded-xl px-2 py-2 text-left";
  if (linha.investimentoId === undefined) return <div className={classes}>{conteudo}</div>;
  const id = linha.investimentoId;
  return (
    <button
      type="button"
      onClick={() => onAbrir(id)}
      className={cn(
        classes,
        "press outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
      )}
    >
      {conteudo}
    </button>
  );
}
