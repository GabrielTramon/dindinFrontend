import {
  CLASSES_INVESTIMENTO,
  classeDoCatalogo,
  detalheDoInvestimento,
  maioresPosicoes,
  mesDaData,
  porcentagensInteiras,
  somarMeses,
  tituloDoInvestimento,
  type AvaliacaoInvestimento,
  type ClasseInvestimento,
  type FatiaCarteira,
  type Investimento,
  type MesDaCarteira,
  type ResumoCarteira,
} from "@/domain";
import { arredondar } from "@/lib/format";

/*
  Os recortes da carteira (pedido do dono, 26/11/2026: "filtrar por tempo,
  por tipo de investimento e etc." + a pizza por tipo). Tudo puro e testado
  (filtros.test.ts); a tela só liga os controles. Mora aqui, e não no
  domain/, porque é jeito de MOSTRAR a carteira: o motor que vai pro backend
  pelo motor:sync não muda.

  - Período: a janela dos gráficos mês a mês e o quanto a carteira rendeu
    nela. Rendeu = o que ela vale no fim − o que valia no começo − o que
    entrou + o que saiu + os proventos (dinheiro posto não é ganho). A % é
    sobre o que estava lá no começo mais o que entrou: em "Tudo" ela bate com
    o "Retorno" do cartão do topo.
  - Tipo: a carteira inteira refeita só com os tipos marcados (nenhum = todos).
  - Cor de cada tipo na pizza: segue o TIPO, nunca a posição na fatia (skill de
    dataviz) — sai da ordem da carteira inteira de hoje e não muda quando um
    filtro tira uma fatia. Até 6 tipos com cor; do 7º em diante, cinza.
*/

// ── período ──────────────────────────────────────────────────────────────────

export const PERIODOS = ["3m", "6m", "12m", "ano", "tudo"] as const;
export type Periodo = (typeof PERIODOS)[number];

/** Os rótulos dos botões; "ano" é o ano de hoje ("2026"). */
export function opcoesDePeriodo(hoje: string): { value: Periodo; label: string }[] {
  return [
    { value: "3m", label: "3 meses" },
    { value: "6m", label: "6 meses" },
    { value: "12m", label: "12 meses" },
    { value: "ano", label: hoje.slice(0, 4) },
    { value: "tudo", label: "Tudo" },
  ];
}

/** "nos últimos 6 meses" / "em 2026" / "desde o começo" — completa "Rendeu …", "Proventos …". */
export function textoDoPeriodo(periodo: Periodo, hoje: string): string {
  switch (periodo) {
    case "3m":
      return "nos últimos 3 meses";
    case "6m":
      return "nos últimos 6 meses";
    case "12m":
      return "nos últimos 12 meses";
    case "ano":
      return `em ${hoje.slice(0, 4)}`;
    case "tudo":
      return "desde o começo";
  }
}

/** O primeiro mês da janela ("2026-09"); null = desde o começo. Os meses contam com o de hoje. */
export function inicioDoPeriodo(periodo: Periodo, hoje: string): string | null {
  const mes = mesDaData(hoje);
  switch (periodo) {
    case "3m":
      return somarMeses(mes, -2);
    case "6m":
      return somarMeses(mes, -5);
    case "12m":
      return somarMeses(mes, -11);
    case "ano":
      return `${hoje.slice(0, 4)}-01`;
    case "tudo":
      return null;
  }
}

export interface JanelaDoPeriodo {
  /** os meses da janela, do mais antigo ao de hoje */
  meses: MesDaCarteira[];
  /** quanto a carteira valia no fim do mês antes da janela (0 quando ela começou dentro) */
  inicial: number;
  /** quanto vale no último mês da janela (hoje) */
  final: number;
  aportes: number;
  resgates: number;
  proventos: number;
  /** final − inicial − aportes + resgates + proventos */
  rendeu: number;
  /** rendeu / (inicial + aportes); null sem nada aplicado */
  rendeuPct: number | null;
}

/** A janela do período sobre a evolução mês a mês (que vem em ordem, do primeiro mês até hoje). */
export function janelaDoPeriodo(evolucao: readonly MesDaCarteira[], periodo: Periodo, hoje: string): JanelaDoPeriodo {
  const inicio = inicioDoPeriodo(periodo, hoje);
  const primeiro = inicio === null ? 0 : evolucao.findIndex((m) => m.mes >= inicio);
  const meses = primeiro < 0 ? [] : evolucao.slice(primeiro);
  const inicial = primeiro > 0 ? evolucao[primeiro - 1]!.patrimonio : 0;
  const final = meses.length > 0 ? meses[meses.length - 1]!.patrimonio : inicial;
  const soma = (campo: "aportes" | "resgates" | "proventos") => arredondar(meses.reduce((s, m) => s + m[campo], 0));
  const aportes = soma("aportes");
  const resgates = soma("resgates");
  const proventos = soma("proventos");
  const rendeu = arredondar(final - inicial - aportes + resgates + proventos);
  const base = inicial + aportes;
  return { meses, inicial, final, aportes, resgates, proventos, rendeu, rendeuPct: base > 0 ? rendeu / base : null };
}

// ── tipo ─────────────────────────────────────────────────────────────────────

/** Os tipos que a pessoa tem, na ordem da carteira (o de mais valor primeiro); sem valor hoje, na ordem do catálogo. */
export function tiposDaCarteira(investimentos: readonly Investimento[], porClasse: readonly FatiaCarteira[]): ClasseInvestimento[] {
  const tem = new Set(investimentos.map((i) => i.classe));
  const comValor = porClasse.map((f) => f.classe).filter((c) => tem.has(c));
  const semValor = [...tem].filter((c) => !comValor.includes(c));
  const catalogo = (c: ClasseInvestimento) => CLASSES_INVESTIMENTO.indexOf(c);
  return [...comValor, ...semValor.sort((a, b) => catalogo(a) - catalogo(b))];
}

/** Só os investimentos dos tipos marcados; nenhum marcado = todos. */
export function filtrarPorTipos(investimentos: readonly Investimento[], tipos: ReadonlySet<ClasseInvestimento>): Investimento[] {
  if (tipos.size === 0) return [...investimentos];
  return investimentos.filter((i) => tipos.has(i.classe));
}

/**
 * Marca ou desmarca um tipo. Marcar o último que faltava volta pra "todos"
 * (o mesmo recorte, com o botão "Todos" aceso), e desmarcar o único também.
 */
export function alternarTipo(
  tipos: ReadonlySet<ClasseInvestimento>,
  tipo: ClasseInvestimento,
  todos: readonly ClasseInvestimento[],
): Set<ClasseInvestimento> {
  const novo = new Set(tipos);
  if (novo.has(tipo)) novo.delete(tipo);
  else novo.add(tipo);
  if (todos.every((t) => novo.has(t))) return new Set();
  return novo;
}

/** "Ações" / "Ações e FIIs" / "Ações, FIIs e Tesouro Direto" */
export function nomesDosTipos(tipos: readonly ClasseInvestimento[]): string {
  const nomes = tipos.map((t) => classeDoCatalogo(t).nome);
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

// ── cores da pizza ───────────────────────────────────────────────────────────

/** quantos tipos ganham cor própria; do 7º em diante, cinza */
export const CORES_DA_PIZZA = 6;
export type CorDaFatia = 1 | 2 | 3 | 4 | 5 | 6 | "cinza";

/** A cor de cada tipo, pela ordem da carteira INTEIRA de hoje (passe o resumo sem filtro). */
export function coresDosTipos(porClasse: readonly FatiaCarteira[]): Map<ClasseInvestimento, CorDaFatia> {
  const cores = new Map<ClasseInvestimento, CorDaFatia>();
  porClasse.forEach((f, i) => cores.set(f.classe, i < CORES_DA_PIZZA ? ((i + 1) as CorDaFatia) : "cinza"));
  return cores;
}

export function corDoTipo(cores: ReadonlyMap<ClasseInvestimento, CorDaFatia>, tipo: ClasseInvestimento): CorDaFatia {
  return cores.get(tipo) ?? "cinza";
}

// ── fatias da pizza ──────────────────────────────────────────────────────────

export interface FatiaDaPizza {
  chave: string;
  nome: string;
  detalhe: string;
  valor: number;
  /** do total da pizza, em fração */
  fracao: number;
  /** porcentagem inteira; as da pizza fecham 100 */
  pct: number;
  cor: CorDaFatia;
  /** o tipo da fatia (ausente na fatia dos investimentos menores) */
  classe?: ClasseInvestimento;
  /** "por investimento": o investimento da fatia */
  investimentoId?: string;
}

function completar(fatias: Omit<FatiaDaPizza, "fracao" | "pct">[]): FatiaDaPizza[] {
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const pcts = porcentagensInteiras(fatias.map((f) => f.valor));
  return fatias.map((f, i) => ({ ...f, fracao: total > 0 ? f.valor / total : 0, pct: pcts[i]! }));
}

/** cinza depois das coloridas; entre iguais, a ordem que veio */
function cinzaNoFim<T extends { cor: CorDaFatia }>(lista: T[]): T[] {
  return [...lista.filter((f) => f.cor !== "cinza"), ...lista.filter((f) => f.cor === "cinza")];
}

/** Uma fatia por tipo com valor, da maior pra menor (as cinzas no fim, juntas). */
export function fatiasPorTipo(resumo: ResumoCarteira, cores: ReadonlyMap<ClasseInvestimento, CorDaFatia>): FatiaDaPizza[] {
  return completar(
    cinzaNoFim(
      resumo.porClasse.map((f) => ({
        chave: f.classe,
        nome: classeDoCatalogo(f.classe).nome,
        detalhe: f.investimentos === 1 ? "1 investimento" : `${f.investimentos} investimentos`,
        valor: f.valor,
        cor: corDoTipo(cores, f.classe),
        classe: f.classe,
      })),
    ),
  );
}

/**
 * Os maiores investimentos (os outros somados numa fatia só), cada um na cor
 * do seu tipo e juntos por tipo — a pizza lê como as faixas dos tipos
 * divididas pelos investimentos.
 */
export function fatiasPorInvestimento(
  resumo: ResumoCarteira,
  cores: ReadonlyMap<ClasseInvestimento, CorDaFatia>,
  quantos: number,
): FatiaDaPizza[] {
  const { maiores, resto } = maioresPosicoes(resumo.avaliacoes, quantos);
  const ordemDoTipo = new Map(resumo.porClasse.map((f, i) => [f.classe, i]));
  const juntos = [...maiores].sort(
    (a, b) => (ordemDoTipo.get(a.investimento.classe) ?? 99) - (ordemDoTipo.get(b.investimento.classe) ?? 99) || b.valor - a.valor,
  );
  const fatias: Omit<FatiaDaPizza, "fracao" | "pct">[] = cinzaNoFim(
    juntos.map((a) => ({
      chave: a.investimento.id,
      nome: tituloDoInvestimento(a.investimento),
      detalhe: classeDoCatalogo(a.investimento.classe).singular,
      valor: a.valor,
      cor: corDoTipo(cores, a.investimento.classe),
      classe: a.investimento.classe,
      investimentoId: a.investimento.id,
    })),
  );
  if (resto.investimentos > 0) {
    fatias.push({
      chave: "menores",
      nome: "Os menores",
      detalhe: `${resto.investimentos} investimentos somados`,
      valor: resto.valor,
      cor: "cinza",
    });
  }
  return completar(fatias);
}

// ── a lista ──────────────────────────────────────────────────────────────────

export const ORDENS = ["valor", "ganho", "nome"] as const;
export type OrdemDaLista = (typeof ORDENS)[number];

export const OPCOES_DE_ORDEM: readonly { value: OrdemDaLista; label: string }[] = [
  { value: "valor", label: "Valor" },
  { value: "ganho", label: "Ganho" },
  { value: "nome", label: "Nome" },
];

const comparaNome = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

/** A ordem dentro de cada tipo. "Mais rendeu" é pelo ganho em reais (encerrados: o resultado). */
export function ordenarAvaliacoes(lista: readonly AvaliacaoInvestimento[], ordem: OrdemDaLista): AvaliacaoInvestimento[] {
  const ganho = (a: AvaliacaoInvestimento) => (a.encerrado ? a.resultado : a.variacao);
  const titulo = (a: AvaliacaoInvestimento) => tituloDoInvestimento(a.investimento);
  return [...lista].sort((a, b) => {
    if (ordem === "valor") return b.valor - a.valor || comparaNome.compare(titulo(a), titulo(b));
    if (ordem === "ganho") return ganho(b) - ganho(a) || comparaNome.compare(titulo(a), titulo(b));
    return comparaNome.compare(titulo(a), titulo(b));
  });
}

/** minúsculo, sem acento e sem espaço sobrando: "Tesouro IPCA+" casa com "ipca" */
export function normalizarBusca(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** O investimento casa com a busca? Procura no nome que aparece, no detalhe, no código, no nome e no emissor. */
export function casaComBusca(a: AvaliacaoInvestimento, busca: string): boolean {
  const termo = normalizarBusca(busca);
  if (termo === "") return true;
  const inv = a.investimento;
  const onde = [tituloDoInvestimento(inv), detalheDoInvestimento(inv), inv.codigo, inv.nome, inv.emissor, classeDoCatalogo(inv.classe).nome]
    .filter((t): t is string => typeof t === "string")
    .map(normalizarBusca)
    .join(" · ");
  return termo.split(" ").every((parte) => onde.includes(parte));
}
