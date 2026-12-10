/*
  A busca de uma ação da B3 pelo código, pra calculadora de análise de ações.
  O navegador pede à rota /api/cotacoes/[codigo] (o servidor do site, que
  guarda o token) e a rota pergunta à brapi.dev. Aqui moram as peças puras (o
  código, a tradução da resposta da brapi pros números da calculadora) e a
  busca, com o fetch injetado: os testes usam um dublê, nunca a brapi de
  verdade.

  Um pedido por ação: o preço de agora, as velas diárias dos últimos 3 meses
  (dão a mínima, a máxima e a valorização de 30 dias e 3 meses) e os módulos
  de fundamentos. O "1 ano" vem da faixa de 52 semanas que a cotação já traz:
  o plano gratuito da brapi só dá 3 meses de histórico.

  Se o plano recusar uma parte (403), a busca tenta de novo sem ela, e lembra
  (por processo) a primeira forma que deu certo, pra não gastar pedido à toa.
  Os números chegam como a calculadora usa: porcentagem em pontos (18 = 18%),
  arredondados.
*/

export type PeriodoDaFaixa = "30d" | "3m" | "1a";

export interface FaixaDoPeriodo {
  minima: number;
  maxima: number;
  /** quanto o preço andou no período, em % (já conta os proventos pagos nele) */
  valorizacao: number | null;
}

export interface DadosDaAcao {
  codigo: string;
  nome: string | null;
  preco: number;
  /** quando a bolsa registrou esse preço (ISO) */
  precoEm: string | null;
  periodos: Partial<Record<PeriodoDaFaixa, FaixaDoPeriodo>>;
  pl: number | null;
  /** % */
  roe: number | null;
  /** (dívida total − caixa) ÷ EBITDA */
  dividaEbitda: number | null;
  /** % dos últimos 12 meses */
  dy: number | null;
  /** pelo ramo que a brapi informa; null = a resposta não disse */
  bancoOuSeguradora: boolean | null;
}

/** "petr4", " PETR4.SA ", "PETR4F" (fracionário) → "PETR4"; null se não parece código da B3 */
export function normalizarCodigo(texto: string): string | null {
  const limpo = texto
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/\.SA$/, "");
  const achado = /^([A-Z][A-Z0-9]{3}\d{1,2})F?$/.exec(limpo);
  return achado ? achado[1] : null;
}

/* ---------- a resposta da brapi (só o que a calculadora lê) ---------- */

interface VelaDaBrapi {
  date?: number | null;
  high?: number | null;
  low?: number | null;
  close?: number | null;
  adjustedClose?: number | null;
}

export interface AcaoDaBrapi {
  symbol?: string | null;
  longName?: string | null;
  shortName?: string | null;
  regularMarketPrice?: number | null;
  regularMarketTime?: string | null;
  fiftyTwoWeekLow?: number | null;
  fiftyTwoWeekHigh?: number | null;
  priceEarnings?: number | null;
  earningsPerShare?: number | null;
  historicalDataPrice?: VelaDaBrapi[] | null;
  summaryProfile?: { industry?: string | null; industryKey?: string | null } | null;
  defaultKeyStatistics?: {
    trailingPE?: number | null;
    dividendYield?: number | null;
    "52WeekChange"?: number | null;
  } | null;
  financialData?: {
    returnOnEquity?: number | null;
    totalDebt?: number | null;
    totalCash?: number | null;
    ebitda?: number | null;
  } | null;
}

const DIA = 86_400_000;
/** a janela começa com até uma semana de folga (feriado, ação que não negociou) */
const FOLGA_DA_JANELA = 7 * DIA;
const JANELA: Record<"30d" | "3m", number> = { "30d": 30 * DIA, "3m": 91 * DIA };

function numero(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

function arredondar(valor: number, casas: number): number {
  const fator = 10 ** casas;
  const r = Math.round(valor * fator) / fator;
  return Object.is(r, -0) ? 0 : r;
}

function faixaDasVelas(velas: readonly VelaDaBrapi[], preco: number, desde: number): FaixaDoPeriodo | null {
  const janela = velas
    .filter((v) => numero(v.date) !== null && (v.date as number) * 1000 >= desde)
    .sort((a, b) => (a.date as number) - (b.date as number));
  const primeira = janela[0];
  // histórico que começa bem depois do início do período não cobre o período
  if (!primeira || (primeira.date as number) * 1000 > desde + FOLGA_DA_JANELA) return null;

  const minimas = janela.map((v) => numero(v.low) ?? numero(v.close)).filter((n): n is number => n !== null && n > 0);
  const maximas = janela.map((v) => numero(v.high) ?? numero(v.close)).filter((n): n is number => n !== null && n > 0);
  if (minimas.length === 0 || maximas.length === 0) return null;

  // o fechamento ajustado (proventos e desdobramentos) conversa com o preço de hoje
  const base = numero(primeira.adjustedClose) ?? numero(primeira.close);
  return {
    // o preço de agora entra na faixa: a vela de hoje pode ainda não ter chegado
    minima: arredondar(Math.min(...minimas, preco), 2),
    maxima: arredondar(Math.max(...maximas, preco), 2),
    valorizacao: base !== null && base > 0 ? arredondar((preco / base - 1) * 100, 1) : null,
  };
}

function faixaDoAno(acao: AcaoDaBrapi, preco: number): FaixaDoPeriodo | null {
  const minima = numero(acao.fiftyTwoWeekLow);
  const maxima = numero(acao.fiftyTwoWeekHigh);
  if (minima === null || maxima === null || minima <= 0 || maxima < minima) return null;
  const variacao = numero(acao.defaultKeyStatistics?.["52WeekChange"]);
  return {
    minima: arredondar(Math.min(minima, preco), 2),
    maxima: arredondar(Math.max(maxima, preco), 2),
    valorizacao: variacao === null ? null : arredondar(variacao * 100, 1),
  };
}

function plDaAcao(acao: AcaoDaBrapi, preco: number): number | null {
  const pronto = numero(acao.priceEarnings) ?? numero(acao.defaultKeyStatistics?.trailingPE);
  if (pronto !== null) return arredondar(pronto, 1);
  // com prejuízo a brapi não manda o P/L: a conta com o lucro por ação dá o negativo
  const lpa = numero(acao.earningsPerShare);
  return lpa === null || lpa === 0 ? null : arredondar(preco / lpa, 1);
}

function dividaDaAcao(acao: AcaoDaBrapi): number | null {
  const divida = numero(acao.financialData?.totalDebt);
  const ebitda = numero(acao.financialData?.ebitda);
  // EBITDA zero ou negativo: a razão não diz nada
  if (divida === null || ebitda === null || ebitda <= 0) return null;
  const caixa = numero(acao.financialData?.totalCash) ?? 0;
  return arredondar((divida - caixa) / ebitda, 2);
}

function ehBancoOuSeguradora(acao: AcaoDaBrapi): boolean | null {
  const ramo = acao.summaryProfile?.industry ?? acao.summaryProfile?.industryKey;
  if (!ramo) return null;
  return /banc|segur/i.test(ramo);
}

/** A resposta da brapi → os números da calculadora; null se nem preço veio. */
export function dadosDaBrapi(acao: AcaoDaBrapi, codigo: string, agora: Date): DadosDaAcao | null {
  const preco = numero(acao.regularMarketPrice);
  if (preco === null || preco <= 0) return null;

  const velas = acao.historicalDataPrice ?? [];
  const periodos: Partial<Record<PeriodoDaFaixa, FaixaDoPeriodo>> = {};
  for (const p of ["30d", "3m"] as const) {
    const faixa = faixaDasVelas(velas, preco, agora.getTime() - JANELA[p]);
    if (faixa) periodos[p] = faixa;
  }
  const ano = faixaDoAno(acao, preco);
  if (ano) periodos["1a"] = ano;

  const roe = numero(acao.financialData?.returnOnEquity);
  const dy = numero(acao.defaultKeyStatistics?.dividendYield);
  const nome = acao.longName?.trim() || acao.shortName?.trim() || null;

  return {
    codigo,
    nome: nome === codigo ? null : nome,
    preco: arredondar(preco, 2),
    precoEm: acao.regularMarketTime ?? null,
    periodos,
    pl: plDaAcao(acao, preco),
    roe: roe === null ? null : arredondar(roe * 100, 1),
    dividaEbitda: dividaDaAcao(acao),
    dy: dy === null ? null : arredondar(dy * 100, 1),
    bancoOuSeguradora: ehBancoOuSeguradora(acao),
  };
}

/* ---------- a busca ---------- */

export type ResultadoDaBusca =
  | { tipo: "achou"; dados: DadosDaAcao }
  | { tipo: "nao-achou" }
  | { tipo: "fora-do-ar"; motivo: "sem-token" | "plano" | "limite" | "falha" };

export const BRAPI_URL = "https://brapi.dev/api/quote";

/** a brapi atualiza o preço a cada 30 min no plano gratuito: guardar mais que isso não ajuda */
export const GUARDAR_POR_SEGUNDOS = 1800;

const MODULOS = "modules=summaryProfile,defaultKeyStatistics,financialData";
const HISTORICO = "range=3mo&interval=1d";

/** da mais completa pra mais simples: o plano que recusar uma parte cai pra próxima */
export const FORMAS_DO_PEDIDO: readonly string[] = [`${HISTORICO}&${MODULOS}`, MODULOS, HISTORICO, ""];

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export function criarBuscaDeCotacao(deps: { fetch?: Fetch; agora?: () => Date } = {}) {
  const buscarNaRede: Fetch = deps.fetch ?? ((url, init) => fetch(url, init));
  const agora = deps.agora ?? (() => new Date());
  // a primeira forma que o plano aceitou (por processo)
  let primeiraForma = 0;

  return async function buscarCotacao(codigo: string, opcoes: { token?: string } = {}): Promise<ResultadoDaBusca> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;

    for (let forma = primeiraForma; forma < FORMAS_DO_PEDIDO.length; forma++) {
      const consulta = FORMAS_DO_PEDIDO[forma];
      const url = `${BRAPI_URL}/${encodeURIComponent(codigo)}${consulta ? `?${consulta}` : ""}`;
      let resposta: Response;
      try {
        resposta = await buscarNaRede(url, {
          headers,
          signal: AbortSignal.timeout(10_000),
          // o cache de dados do Next guarda só as respostas 200, por URL
          next: { revalidate: GUARDAR_POR_SEGUNDOS },
        });
      } catch {
        return { tipo: "fora-do-ar", motivo: "falha" };
      }

      if (resposta.status === 403) continue; // o plano não cobre esta forma
      if (resposta.status === 404 || resposta.status === 400) return { tipo: "nao-achou" };
      if (resposta.status === 401) return { tipo: "fora-do-ar", motivo: "sem-token" };
      if (resposta.status === 429) return { tipo: "fora-do-ar", motivo: "limite" };
      if (!resposta.ok) return { tipo: "fora-do-ar", motivo: "falha" };

      let corpo: { results?: AcaoDaBrapi[] };
      try {
        corpo = (await resposta.json()) as { results?: AcaoDaBrapi[] };
      } catch {
        return { tipo: "fora-do-ar", motivo: "falha" };
      }
      primeiraForma = forma;
      const acao = corpo.results?.[0];
      const dados = acao ? dadosDaBrapi(acao, codigo, agora()) : null;
      return dados ? { tipo: "achou", dados } : { tipo: "nao-achou" };
    }
    return { tipo: "fora-do-ar", motivo: "plano" };
  };
}

/* ---------- o navegador pedindo à rota do site ---------- */

export type RespostaDaRota =
  | { tipo: "achou"; dados: DadosDaAcao }
  | { tipo: "invalido" }
  | { tipo: "nao-achou" }
  | { tipo: "fora-do-ar" }
  | { tipo: "cancelado" };

/** GET /api/cotacoes/[codigo], do navegador; nunca lança */
export async function pedirCotacao(
  codigo: string,
  opcoes: { fetch?: Fetch; signal?: AbortSignal } = {},
): Promise<RespostaDaRota> {
  const buscarNaRede: Fetch = opcoes.fetch ?? ((url, init) => fetch(url, init));
  try {
    const resposta = await buscarNaRede(`/api/cotacoes/${encodeURIComponent(codigo)}`, {
      signal: opcoes.signal,
      headers: { Accept: "application/json" },
    });
    if (resposta.status === 400) return { tipo: "invalido" };
    if (resposta.status === 404) return { tipo: "nao-achou" };
    if (!resposta.ok) return { tipo: "fora-do-ar" };
    const dados = (await resposta.json()) as DadosDaAcao | null;
    if (typeof dados?.preco !== "number" || typeof dados.codigo !== "string") return { tipo: "fora-do-ar" };
    return { tipo: "achou", dados };
  } catch {
    return opcoes.signal?.aborted ? { tipo: "cancelado" } : { tipo: "fora-do-ar" };
  }
}
