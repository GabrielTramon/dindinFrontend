import {
  classeDoCatalogo,
  cotacaoSchemaDe,
  dadosInvestimentoSchema,
  erroDeDataNoFuturo,
  lancamentoSchemaDe,
  modoDaClasse,
  subtipoDe,
  SUBTIPO_SEM_TAXA,
  type ClasseInvestimento,
  type DiasQueRende,
  type Indexador,
  type Investimento,
  type Lancamento,
  type TipoLancamento,
} from "@/domain";
import { ApiError } from "@/lib/api";
import type { AlteracaoInvestimento, LancamentoEnvio, NovoInvestimento } from "@/lib/api-investimentos";
import { arredondar } from "@/lib/format";

/*
  O caminho entre o que a pessoa digita e o que vai pra API, sem tela (testado
  em formulario.test.ts):
  - o rascunho guarda o formulário como ele é (a taxa em %, "vou informar o
    saldo" como uma opção de "como rende");
  - `montar…` valida com os MESMOS schemas do domínio que a API usa e devolve o
    corpo pronto ou os erros por campo do rascunho;
  - `errosDoServidor` põe cada `details` da API no campo certo do rascunho.
*/

export type Erros = Partial<Record<string, string>>;

/** "saldo" = sem taxa contratada: a pessoa informa o saldo do extrato. */
export type ComoRende = Indexador | "saldo";

export interface RascunhoInvestimento {
  classe: ClasseInvestimento;
  codigo: string;
  nome: string;
  subtipo?: string;
  emissor: string;
  /** renda fixa e outros: como rende; no Tesouro vem do título */
  rende?: ComoRende;
  /** a taxa como a pessoa digita, em %: 12,5 (% ao ano), 110 (% do CDI), 6,2 (IPCA + 6,2%) */
  taxaPct?: number;
  /** em que dias a taxa rende (só vai pra API quando há taxa; o Tesouro é sempre dia útil) */
  rendeEm: DiasQueRende;
  vencimento: string;
  /* a primeira operação (só ao adicionar) */
  data: string;
  quantidade?: number;
  preco?: number;
  custos?: number;
  valor?: number;
  /** o preço de uma unidade (cotas) ou o saldo (valor) hoje — opcional */
  hoje?: number;
}

export function rascunhoVazio(classe: ClasseInvestimento, hoje: string): RascunhoInvestimento {
  return {
    classe,
    codigo: "",
    nome: "",
    emissor: "",
    vencimento: "",
    data: hoje,
    // renda fixa começa no jeito mais comum; "outros" no saldo (como sempre foi); o Tesouro espera o título
    rende: classe === "renda_fixa" ? "cdi" : classe === "outro" ? "saldo" : undefined,
    // o comum (CDB, LCI, Tesouro); quem rende todo dia marca
    rendeEm: "uteis",
  };
}

/** O formulário de edição começa com o que está gravado. */
export function rascunhoDe(inv: Investimento, hoje: string): RascunhoInvestimento {
  const rende: ComoRende | undefined =
    inv.classe === "tesouro" ? inv.indexador : temComoRende(inv.classe) ? (inv.indexador ?? "saldo") : undefined;
  return {
    ...rascunhoVazio(inv.classe, hoje),
    codigo: inv.codigo ?? "",
    nome: inv.nome ?? "",
    subtipo: inv.subtipo,
    emissor: inv.emissor ?? "",
    rende,
    taxaPct: inv.taxa === undefined ? undefined : arredondar(inv.taxa * 100, 4),
    rendeEm: inv.rendeEm ?? "uteis",
    vencimento: inv.vencimento ?? "",
  };
}

/** A classe pergunta "como rende" (taxa ou saldo)? O Tesouro não: a taxa vem do título. */
export function temComoRende(classe: ClasseInvestimento): boolean {
  return classe !== "tesouro" && classeDoCatalogo(classe).indexavel;
}

/** O indexador que o rascunho escolheu: o do título (Tesouro), o de "como rende" (renda fixa, outros) ou nenhum. */
export function indexadorDo(r: Pick<RascunhoInvestimento, "classe" | "subtipo" | "rende">): Indexador | undefined {
  if (r.classe === "tesouro") return subtipoDe("tesouro", r.subtipo)?.indexador;
  if (temComoRende(r.classe) && r.rende !== undefined && r.rende !== "saldo" && r.subtipo !== SUBTIPO_SEM_TAXA) return r.rende;
  return undefined;
}

/** Os dados do investimento (sem operação) no formato do schema do domínio. */
function dadosDo(r: RascunhoInvestimento) {
  const c = classeDoCatalogo(r.classe);
  const indexador = indexadorDo(r);
  return {
    classe: r.classe,
    codigo: c.modo === "cotas" ? r.codigo : undefined,
    nome: r.nome,
    subtipo: r.subtipo,
    emissor: r.classe === "renda_fixa" ? r.emissor : undefined,
    indexador,
    taxa: indexador !== undefined && r.taxaPct !== undefined ? arredondar(r.taxaPct / 100, 6) : undefined,
    // a pergunta só existe com taxa; o Tesouro rende sempre em dia útil e não pergunta
    rendeEm: indexador !== undefined && r.classe !== "tesouro" ? r.rendeEm : undefined,
    vencimento: c.indexavel && r.vencimento !== "" ? r.vencimento : undefined,
  };
}

/** a chave do schema → o campo do rascunho */
const CAMPO_DO_RASCUNHO: Record<string, string> = { indexador: "rende", taxa: "taxaPct" };

function errosDoSchema(issues: readonly { path: readonly PropertyKey[]; message: string }[], prefixo = ""): Erros {
  const erros: Erros = {};
  for (const issue of issues) {
    const chave = String(issue.path[0] ?? "");
    const campo = prefixo + (CAMPO_DO_RASCUNHO[chave] ?? chave);
    erros[campo] ??= issue.message;
  }
  return erros;
}

export type Montado<T> = { ok: true; valor: T } | { ok: false; erros: Erros };

/** O investimento novo, com a primeira operação (compra ou aplicação) e o preço/saldo de hoje, se veio. */
export function montarNovo(r: RascunhoInvestimento, hoje: string): Montado<NovoInvestimento> {
  const dados = dadosInvestimentoSchema.safeParse(dadosDo(r));
  const erros: Erros = dados.success ? {} : errosDoSchema(dados.error.issues);

  const cotas = modoDaClasse(r.classe) === "cotas";
  const lancamento = lancamentoSchemaDe(r.classe).safeParse(
    cotas
      ? { tipo: "compra", data: r.data, quantidade: r.quantidade, preco: r.preco, custos: r.custos }
      : { tipo: "compra", data: r.data, valor: r.valor },
  );
  if (!lancamento.success) Object.assign(erros, { ...errosDoSchema(lancamento.error.issues), ...erros });
  const futuro = erroDeDataNoFuturo(r.data, hoje);
  if (futuro) erros.data ??= futuro;

  let cotacao: { data: string; valor: number } | undefined;
  if (r.hoje !== undefined) {
    const lida = cotacaoSchemaDe(r.classe).safeParse({ data: hoje, valor: r.hoje });
    if (lida.success) cotacao = lida.data;
    else erros.hoje ??= lida.error.issues[0]?.message;
  }

  if (!dados.success || !lancamento.success || Object.keys(erros).length > 0) return { ok: false, erros };
  return { ok: true, valor: { ...dados.data, lancamento: lancamento.data, cotacao } };
}

/**
 * A alteração dos dados (sem operações): manda todos os campos, com `null` no
 * que ficou vazio — é o que limpa um campo que tinha valor. A classe não muda aqui.
 */
export function montarAlteracao(r: RascunhoInvestimento): Montado<AlteracaoInvestimento> {
  const dados = dadosInvestimentoSchema.safeParse(dadosDo(r));
  if (!dados.success) return { ok: false, erros: errosDoSchema(dados.error.issues) };
  const d = dados.data;
  return {
    ok: true,
    valor: {
      codigo: d.codigo ?? null,
      nome: d.nome ?? null,
      subtipo: d.subtipo ?? null,
      emissor: d.emissor ?? null,
      indexador: d.indexador ?? null,
      taxa: d.taxa ?? null,
      rendeEm: d.rendeEm ?? null,
      vencimento: d.vencimento ?? null,
    },
  };
}

// ── uma operação ─────────────────────────────────────────────────────────────

export interface RascunhoLancamento {
  tipo: TipoLancamento;
  data: string;
  quantidade?: number;
  preco?: number;
  custos?: number;
  valor?: number;
  /** modo valor, resgate: o saldo zerou (grava saldo 0 no dia) */
  resgatouTudo: boolean;
}

export function rascunhoDeLancamento(hoje: string, l?: Lancamento): RascunhoLancamento {
  return l
    ? { tipo: l.tipo, data: l.data, quantidade: l.quantidade, preco: l.preco, custos: l.custos, valor: l.valor, resgatouTudo: false }
    : { tipo: "compra", data: hoje, resgatouTudo: false };
}

export function montarLancamento(
  r: RascunhoLancamento,
  classe: ClasseInvestimento,
  hoje: string,
): Montado<{ lancamento: LancamentoEnvio; zerarSaldo: boolean }> {
  const negociacao = r.tipo !== "provento";
  const cotas = modoDaClasse(classe) === "cotas";
  const entrada =
    cotas && negociacao
      ? { tipo: r.tipo, data: r.data, quantidade: r.quantidade, preco: r.preco, custos: r.custos }
      : { tipo: r.tipo, data: r.data, valor: r.valor, custos: negociacao ? r.custos : undefined };
  const lido = lancamentoSchemaDe(classe).safeParse(entrada);
  const erros: Erros = lido.success ? {} : errosDoSchema(lido.error.issues);
  const futuro = erroDeDataNoFuturo(r.data, hoje);
  if (futuro) erros.data ??= futuro;
  if (!lido.success || Object.keys(erros).length > 0) return { ok: false, erros };
  return { ok: true, valor: { lancamento: lido.data, zerarSaldo: !cotas && r.tipo === "venda" && r.resgatouTudo } };
}

// ── os erros da API ──────────────────────────────────────────────────────────

/** `details` da API por campo do rascunho ("lancamento.quantidade" → "quantidade", "cotacao.valor" → "hoje"). */
export function errosDoServidor(erro: unknown): Erros | null {
  if (!(erro instanceof ApiError) || !erro.details) return null;
  const erros: Erros = {};
  for (const [chave, mensagem] of Object.entries(erro.details)) {
    const [primeiro = "", segundo] = chave.split(".");
    let campo: string;
    if (primeiro === "cotacao") campo = "hoje";
    else if (primeiro === "lancamento" && segundo) campo = segundo;
    else campo = CAMPO_DO_RASCUNHO[primeiro] ?? primeiro;
    erros[campo] ??= mensagem;
  }
  return erros;
}

/** O total de uma compra/venda de cotas enquanto a pessoa digita (null até ter quantidade e preço). */
export function totalDigitado(quantidade: number | undefined, preco: number | undefined, custos: number | undefined, tipo: TipoLancamento) {
  if (quantidade === undefined || preco === undefined) return null;
  const bruto = quantidade * preco;
  return arredondar(tipo === "venda" ? bruto - (custos ?? 0) : bruto + (custos ?? 0));
}
