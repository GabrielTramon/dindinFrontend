import {
  CLASSES_INVESTIMENTO,
  DIAS_QUE_RENDE,
  INDEXADORES,
  TIPOS_LANCAMENTO,
  type ClasseInvestimento,
  type Cotacao,
  type DiasQueRende,
  type Indexador,
  type Indices,
  type Investimento,
  type Lancamento,
  type PontoIndice,
  type TipoLancamento,
} from "@/domain";
import { ApiError, chamar, ehObjeto, lerJson } from "./api";

/*
  Cliente das rotas de investimentos (dindinBackend, módulo `investimentos`).
  Todas exigem sessão: 401 é sessão vencida e quem chama tira a sessão.

  A API manda `null` nos opcionais ausentes; o domínio só conhece `undefined`.
  A tradução mora aqui (`paraDominio`), e a ida (`semNulos`) manda só o que
  tem valor — campo vazio de formulário nem sai do navegador.

  Toda mudança dentro de um investimento (operação, cotação) devolve o
  investimento inteiro: a tela troca o cartão e o domínio recalcula a carteira.
*/

/* ---------- formatos que a API devolve ---------- */

interface LancamentoApi {
  id: string;
  tipo: TipoLancamento;
  data: string;
  quantidade: number | null;
  preco: number | null;
  valor: number | null;
  custos: number | null;
}

interface InvestimentoApi {
  id: string;
  classe: ClasseInvestimento;
  codigo: string | null;
  nome: string | null;
  subtipo: string | null;
  emissor: string | null;
  indexador: Indexador | null;
  taxa: number | null;
  /** ausente numa API de antes do campo (27/11/2026): vale como null (dias úteis) */
  rendeEm?: DiasQueRende | null;
  vencimento: string | null;
  lancamentos: LancamentoApi[];
  cotacoes: Cotacao[];
}

const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;

const texto = (v: unknown) => v === null || typeof v === "string";
const numero = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v));

function ehLancamentoApi(v: unknown): v is LancamentoApi {
  return (
    ehObjeto(v) &&
    typeof v.id === "string" &&
    (TIPOS_LANCAMENTO as readonly unknown[]).includes(v.tipo) &&
    typeof v.data === "string" &&
    RE_DATA.test(v.data) &&
    numero(v.quantidade) &&
    numero(v.preco) &&
    numero(v.valor) &&
    numero(v.custos)
  );
}

function ehCotacaoApi(v: unknown): v is Cotacao {
  return ehObjeto(v) && typeof v.data === "string" && RE_DATA.test(v.data) && typeof v.valor === "number";
}

function ehInvestimentoApi(v: unknown): v is InvestimentoApi {
  return (
    ehObjeto(v) &&
    typeof v.id === "string" &&
    (CLASSES_INVESTIMENTO as readonly unknown[]).includes(v.classe) &&
    texto(v.codigo) &&
    texto(v.nome) &&
    texto(v.subtipo) &&
    texto(v.emissor) &&
    (v.indexador === null || (INDEXADORES as readonly unknown[]).includes(v.indexador)) &&
    numero(v.taxa) &&
    (v.rendeEm === undefined || v.rendeEm === null || (DIAS_QUE_RENDE as readonly unknown[]).includes(v.rendeEm)) &&
    (v.vencimento === null || (typeof v.vencimento === "string" && RE_DATA.test(v.vencimento))) &&
    Array.isArray(v.lancamentos) &&
    v.lancamentos.every(ehLancamentoApi) &&
    Array.isArray(v.cotacoes) &&
    v.cotacoes.every(ehCotacaoApi)
  );
}

function ehLista(v: unknown): v is { items: InvestimentoApi[] } {
  return ehObjeto(v) && Array.isArray(v.items) && v.items.every(ehInvestimentoApi);
}

/** null → ausente (a chave nem entra no objeto) */
function opcional<T>(valor: T | null): T | undefined {
  return valor === null ? undefined : valor;
}

function semChavesVazias<T extends object>(objeto: T): T {
  return Object.fromEntries(Object.entries(objeto).filter(([, v]) => v !== undefined)) as T;
}

/** A forma da API → a forma do domínio (undefined nos ausentes). */
export function paraDominio(api: InvestimentoApi): Investimento {
  return semChavesVazias({
    id: api.id,
    classe: api.classe,
    codigo: opcional(api.codigo),
    nome: opcional(api.nome),
    subtipo: opcional(api.subtipo),
    emissor: opcional(api.emissor),
    indexador: opcional(api.indexador),
    taxa: opcional(api.taxa),
    rendeEm: opcional(api.rendeEm ?? null),
    vencimento: opcional(api.vencimento),
    lancamentos: api.lancamentos.map(
      (l): Lancamento =>
        semChavesVazias({
          id: l.id,
          tipo: l.tipo,
          data: l.data,
          quantidade: opcional(l.quantidade),
          preco: opcional(l.preco),
          valor: opcional(l.valor),
          custos: opcional(l.custos),
        }),
    ),
    cotacoes: api.cotacoes.map((c) => ({ data: c.data, valor: c.valor })),
  });
}

/* ---------- corpos ---------- */

/** Os dados de um investimento como a tela manda. Ausente = não manda. */
export interface DadosInvestimentoEnvio {
  classe: ClasseInvestimento;
  codigo?: string;
  nome?: string;
  subtipo?: string;
  emissor?: string;
  indexador?: Indexador;
  taxa?: number;
  rendeEm?: DiasQueRende;
  vencimento?: string;
}

export type LancamentoEnvio = Omit<Lancamento, "id">;

export interface NovoInvestimento extends DadosInvestimentoEnvio {
  /** a primeira operação, no mesmo pedido */
  lancamento?: LancamentoEnvio;
  /** o preço (ou saldo) de hoje, opcional */
  cotacao?: Cotacao;
}

/**
 * Alteração: ausente não mexe; `null` limpa. A classe nunca é limpa — trocar a
 * classe só vale dentro do mesmo jeito de registrar (a API diz quando não dá).
 */
export type AlteracaoInvestimento = Partial<{
  [K in keyof Omit<DadosInvestimentoEnvio, "classe">]: DadosInvestimentoEnvio[K] | null;
}> & { classe?: ClasseInvestimento };

/* ---------- rotas ---------- */

async function investimentoDa(resposta: Response): Promise<Investimento> {
  return paraDominio(await lerJson(resposta, ehInvestimentoApi));
}

const caminhoDo = (id: string) => `/investimentos/${encodeURIComponent(id)}`;

/** GET /investimentos — todos, na ordem em que foram criados. */
export async function listarInvestimentos(token: string): Promise<Investimento[]> {
  const resposta = await chamar({ metodo: "GET", caminho: "/investimentos", token });
  const { items } = await lerJson(resposta, ehLista);
  return items.map(paraDominio);
}

/** POST /investimentos (201): o investimento com a primeira operação (e a cotação), num pedido só. */
export async function criarInvestimento(token: string, novo: NovoInvestimento): Promise<Investimento> {
  const resposta = await chamar({ metodo: "POST", caminho: "/investimentos", token, corpo: semChavesVazias(novo) });
  return investimentoDa(resposta);
}

/** PATCH /investimentos/:id */
export async function alterarInvestimento(token: string, id: string, alteracao: AlteracaoInvestimento): Promise<Investimento> {
  const resposta = await chamar({ metodo: "PATCH", caminho: caminhoDo(id), token, corpo: semChavesVazias(alteracao) });
  return investimentoDa(resposta);
}

/** DELETE /investimentos/:id (204) — as operações e cotações vão junto. */
export async function excluirInvestimento(token: string, id: string): Promise<void> {
  await chamar({ metodo: "DELETE", caminho: caminhoDo(id), token });
}

/** POST /investimentos/:id/lancamentos (201) → o investimento inteiro. 422 = a venda passa do que tinha. */
export async function registrarLancamento(token: string, id: string, lancamento: LancamentoEnvio): Promise<Investimento> {
  const resposta = await chamar({
    metodo: "POST",
    caminho: `${caminhoDo(id)}/lancamentos`,
    token,
    corpo: semChavesVazias(lancamento),
  });
  return investimentoDa(resposta);
}

/** PUT /investimentos/:id/lancamentos/:lancamentoId — troca a operação inteira. */
export async function substituirLancamento(
  token: string,
  id: string,
  lancamentoId: string,
  lancamento: LancamentoEnvio,
): Promise<Investimento> {
  const resposta = await chamar({
    metodo: "PUT",
    caminho: `${caminhoDo(id)}/lancamentos/${encodeURIComponent(lancamentoId)}`,
    token,
    corpo: semChavesVazias(lancamento),
  });
  return investimentoDa(resposta);
}

/** DELETE /investimentos/:id/lancamentos/:lancamentoId → o investimento inteiro. */
export async function removerLancamento(token: string, id: string, lancamentoId: string): Promise<Investimento> {
  const resposta = await chamar({
    metodo: "DELETE",
    caminho: `${caminhoDo(id)}/lancamentos/${encodeURIComponent(lancamentoId)}`,
    token,
  });
  return investimentoDa(resposta);
}

/** PUT /investimentos/:id/cotacoes/:data — o preço de uma unidade (cotas) ou o saldo (valor) naquele dia. */
export async function definirCotacao(token: string, id: string, cotacao: Cotacao): Promise<Investimento> {
  if (!RE_DATA.test(cotacao.data)) throw new ApiError(400, "VALIDACAO", "Data inválida", { data: "Data inválida" });
  const resposta = await chamar({
    metodo: "PUT",
    caminho: `${caminhoDo(id)}/cotacoes/${cotacao.data}`,
    token,
    corpo: { valor: cotacao.valor },
  });
  return investimentoDa(resposta);
}

/* ---------- índices oficiais (CDI, Selic, IPCA) ---------- */

function ehSerie(v: unknown): v is PontoIndice[] {
  return (
    Array.isArray(v) &&
    v.every((p) => ehObjeto(p) && typeof p.data === "string" && RE_DATA.test(p.data) && typeof p.valor === "number" && Number.isFinite(p.valor))
  );
}

function ehIndices(v: unknown): v is { cdi: PontoIndice[]; selic: PontoIndice[]; ipca: PontoIndice[] } {
  return ehObjeto(v) && ehSerie(v.cdi) && ehSerie(v.selic) && ehSerie(v.ipca);
}

/**
 * GET /indices?desde=AAAA-MM-DD — as séries oficiais (Banco Central) que a renda
 * fixa pós-fixada precisa, em fração: CDI e Selic ao dia, IPCA ao mês. Série
 * vazia = não deu pra saber (a carteira cai pro saldo informado).
 */
export async function buscarIndices(token: string, desde: string): Promise<Indices> {
  const resposta = await chamar({ metodo: "GET", caminho: `/indices?desde=${encodeURIComponent(desde)}`, token });
  const { cdi, selic, ipca } = await lerJson(resposta, ehIndices);
  return {
    ...(cdi.length > 0 ? { cdi } : {}),
    ...(selic.length > 0 ? { selic } : {}),
    ...(ipca.length > 0 ? { ipca } : {}),
  };
}

/** DELETE /investimentos/:id/cotacoes/:data → o investimento inteiro. */
export async function removerCotacao(token: string, id: string, data: string): Promise<Investimento> {
  if (!RE_DATA.test(data)) throw new ApiError(400, "VALIDACAO", "Data inválida", { data: "Data inválida" });
  const resposta = await chamar({ metodo: "DELETE", caminho: `${caminhoDo(id)}/cotacoes/${data}`, token });
  return investimentoDa(resposta);
}
