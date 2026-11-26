import { ChevronDown } from "lucide-react";
import { staggerStyle } from "@/components/motion/stagger";
import {
  NOME_INDEXADOR,
  classeDoCatalogo,
  detalheDoInvestimento,
  formatarData,
  formatarPreco,
  formatarQuantidade,
  tituloDoInvestimento,
  type AvaliacaoInvestimento,
  type ClasseInvestimento,
  type ResumoCarteira,
} from "@/domain";
import { formatBRL, formatPct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { casaComBusca, ordenarAvaliacoes, type OrdemDaLista } from "./filtros";
import { SeloClasse } from "./icone-classe";

/*
  Os investimentos, agrupados por tipo (na ordem do maior pro menor). Cada
  linha é um botão que abre o investimento: o nome, o que ele é, a posição
  (quantidade × preço de hoje) e de onde veio esse preço — quem lê precisa
  saber se o ganho é de verdade ou se é o preço da compra parado. Os
  encerrados (vendidos ou resgatados) ficam recolhidos no fim.
*/

/** De onde saiu o valor de hoje, em poucas palavras. */
export function textoDaFonte(a: AvaliacaoInvestimento): string {
  switch (a.fonte) {
    case "cotacao":
      return `preço de ${formatarData(a.dataDaFonte ?? a.data)}`;
    case "operacao":
      return "preço da última operação";
    case "taxa":
      return "calculado pela taxa";
    case "saldo":
      return a.investimento.indexador && a.semIndice === null
        ? `saldo de ${formatarData(a.dataDaFonte ?? a.data)} + a taxa`
        : `saldo de ${formatarData(a.dataDaFonte ?? a.data)}`;
    case "aplicado":
      return a.semIndice ? `falta o ${NOME_INDEXADOR[a.semIndice]}: vale o aplicado` : "sem saldo informado: vale o aplicado";
  }
}

/** a fonte pede atualização? (preço parado ou só o aplicado) */
export function precisaAtualizar(a: AvaliacaoInvestimento): boolean {
  return !a.encerrado && (a.fonte === "operacao" || a.fonte === "aplicado");
}

function sinal(valor: number): string {
  const r = Math.round(valor);
  if (r === 0) return formatBRL(0);
  return `${r > 0 ? "+" : "−"}${formatBRL(Math.abs(r))}`;
}

function Linha({ a, i, onAbrir }: { a: AvaliacaoInvestimento; i: number; onAbrir: (id: string) => void }) {
  const inv = a.investimento;
  const cotas = a.modo === "cotas";
  const titulo = tituloDoInvestimento(inv);
  const variacao = a.encerrado ? a.resultado : a.variacao;
  const pct = a.encerrado ? null : a.variacaoPct;
  const r = Math.round(variacao);
  return (
    <li className="enter-up" style={staggerStyle(Math.min(i, 10))}>
      <button
        type="button"
        onClick={() => onAbrir(inv.id)}
        className="press grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-3 text-left outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        <span className="grid min-w-0 gap-0.5">
          <span className="truncate font-extrabold tracking-tight">{titulo}</span>
          <span className="truncate text-sm text-ink-2">{detalheDoInvestimento(inv)}</span>
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {cotas && !a.encerrado && a.preco !== null && (
              <span className="tnum">
                {formatarQuantidade(a.posicao.quantidade, inv.classe)} × {formatarPreco(a.preco)}
              </span>
            )}
            {cotas && !a.encerrado && a.posicao.precoMedio !== null && (
              <span className="tnum">médio {formatarPreco(a.posicao.precoMedio)}</span>
            )}
            {!cotas && !a.encerrado && <span className="tnum">aplicado {formatBRL(a.posicao.aplicado)}</span>}
            {a.encerrado ? (
              <span>encerrado</span>
            ) : (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5",
                  precisaAtualizar(a) ? "bg-warn-soft font-semibold text-warn" : "bg-muted text-ink-2",
                )}
              >
                {textoDaFonte(a)}
              </span>
            )}
          </span>
        </span>
        <span className="grid justify-items-end gap-0.5">
          <span className="font-extrabold tracking-tight tnum">{formatBRL(a.valor)}</span>
          <span className={cn("text-sm font-bold tnum", r < 0 ? "text-warn" : r > 0 ? "text-primary" : "text-muted-foreground")}>
            {sinal(variacao)}
            {pct !== null && r !== 0 && <span className="font-semibold"> · {formatPct(Math.abs(pct), Math.abs(pct) < 0.1 ? 1 : 0)}</span>}
          </span>
          {a.encerrado && <span className="text-xs text-muted-foreground">resultado</span>}
        </span>
      </button>
    </li>
  );
}

/** "34% da carteira"; abaixo de 1%, "menos de 1%" */
function pctDaCarteira(valor: number, patrimonio: number): string {
  const fracao = patrimonio > 0 ? valor / patrimonio : 0;
  return fracao > 0 && fracao < 0.005 ? "menos de 1% da carteira" : `${formatPct(fracao)} da carteira`;
}

export function ListaInvestimentos({
  resumo,
  patrimonioTotal,
  ordem: ordemDaLista,
  busca,
  onLimparBusca,
  onAbrir,
}: {
  resumo: ResumoCarteira;
  /** o patrimônio da carteira INTEIRA: a % de cada tipo é sempre dela, com ou sem filtro */
  patrimonioTotal: number;
  ordem: OrdemDaLista;
  busca: string;
  onLimparBusca: () => void;
  onAbrir: (id: string) => void;
}) {
  const visiveis = resumo.avaliacoes.filter((a) => casaComBusca(a, busca));
  const ativos = visiveis.filter((a) => !a.encerrado);
  const encerrados = ordenarAvaliacoes(
    visiveis.filter((a) => a.encerrado),
    ordemDaLista,
  );
  const buscando = busca.trim() !== "";

  // os tipos na ordem do patrimônio; quem não tem valor (tudo zerado, sem preço) vai no fim
  const ordem = new Map(resumo.porClasse.map((f, i) => [f.classe, i]));
  const grupos = new Map<ClasseInvestimento, AvaliacaoInvestimento[]>();
  for (const a of ativos) grupos.set(a.investimento.classe, [...(grupos.get(a.investimento.classe) ?? []), a]);
  const classes = [...grupos.keys()].sort((a, b) => (ordem.get(a) ?? 99) - (ordem.get(b) ?? 99));

  if (visiveis.length === 0) {
    return (
      <div className="grid justify-items-start gap-3 rounded-3xl border bg-card p-5 sm:p-6">
        <p className="text-pretty text-ink-2">
          Nenhum investimento com “<strong className="font-bold text-foreground">{busca.trim()}</strong>”
          {resumo.avaliacoes.length > 0 ? " nesse filtro." : "."}
        </p>
        <button
          type="button"
          onClick={onLimparBusca}
          className="press inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          Limpar a busca
        </button>
      </div>
    );
  }

  // um cartão só, com cada tipo separado por um fio (um cartão por tipo virava uma pilha)
  return (
    <div className="divide-y rounded-3xl border bg-card px-2 sm:px-3">
      {classes.map((classe) => {
        const lista = ordenarAvaliacoes(grupos.get(classe)!, ordemDaLista);
        const total = lista.reduce((s, a) => s + a.valor, 0);
        const c = classeDoCatalogo(classe);
        return (
          <section
            key={classe}
            id={`classe-${classe}`}
            aria-labelledby={`classe-${classe}-titulo`}
            className="scroll-mt-24 py-3"
          >
            <header className="flex items-center gap-3 px-2 pt-1 pb-2 sm:px-3">
              <SeloClasse classe={classe} />
              <div className="grid min-w-0 flex-1">
                <h3 id={`classe-${classe}-titulo`} className="truncate text-lg font-extrabold tracking-tight">
                  {c.nome}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {lista.length === 1 ? "1 investimento" : `${lista.length} investimentos`} · {pctDaCarteira(total, patrimonioTotal)}
                </p>
              </div>
              <p className="shrink-0 text-right font-extrabold tracking-tight tnum">{formatBRL(total)}</p>
            </header>
            <ul className="grid gap-0.5">
              {lista.map((a, i) => (
                <Linha key={a.investimento.id} a={a} i={i} onAbrir={onAbrir} />
              ))}
            </ul>
          </section>
        );
      })}

      {encerrados.length > 0 && (
        // buscando, o que casou entre os encerrados já vem aberto (a key remonta ao mudar)
        <details key={buscando ? "buscando" : "lista"} open={buscando || undefined} className="details-anim group py-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3 py-2 font-bold outline-none hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring">
            <span>
              Encerrados <span className="font-semibold text-muted-foreground">({encerrados.length})</span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-5 text-muted-foreground transition-transform duration-(--duration-base) group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <p className="px-3 pb-2 text-sm text-pretty text-muted-foreground">
            Vendidos ou resgatados por inteiro. O número de cada um é o resultado: o que entrou menos o que saiu, com os proventos.
          </p>
          <ul className="grid gap-0.5 border-t pt-1">
            {encerrados.map((a, i) => (
              <Linha key={a.investimento.id} a={a} i={i} onAbrir={onAbrir} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
