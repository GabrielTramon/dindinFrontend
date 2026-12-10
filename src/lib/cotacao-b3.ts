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

  Junto, em paralelo, um SEGUNDO pedido só com as velas semanais da série
  mais longa que o plano aceita (FORMAS_DO_HISTORICO): dá os períodos de anos
  da nota (5 anos, 10 anos, tudo) e o gráfico de preço de 1 ano em diante
  (src/lib/historico-de-preco.ts). Fica 6 h no cache do Next (o preço de agora
  vem do primeiro pedido). Plano que recusa (403) as formas todas: a busca
  segue sem ele, e por 6 h nem tenta de novo; falha de rede ou limite só
  deixam o histórico de fora desta vez.

  O lucro ao longo dos anos (a DRE anual e a trimestral) vai na forma mais
  completa do mesmo pedido. Em 10/12/2026 o plano da chave do dono aceitava,
  mas pode ser recurso de período de teste: se a brapi passar a recusar, a
  busca cai pra forma de antes e só o histórico some (a nota avisa).

  As peças puras (tipos, dadosDaBrapi, historicoDoLucro, normalizarCodigo, as
  formas do pedido) moram em src/domain/dados-da-acao.ts, que o alerta de
  ações do backend também usa; este arquivo reexporta tudo de lá.
*/

import {
  BRAPI_URL,
  dadosDaBrapi,
  FORMAS_DO_HISTORICO,
  FORMAS_DO_PEDIDO,
  type AcaoDaBrapi,
  type DadosDaAcao,
  type VelaDaBrapi,
} from "@/domain/dados-da-acao";
import { lerHistorico, pontosDasVelas, type HistoricoDePreco } from "./historico-de-preco";

export * from "@/domain/dados-da-acao";

/* ---------- a busca ---------- */

export type ResultadoDaBusca =
  | { tipo: "achou"; dados: DadosDaAcao; historico: HistoricoDePreco }
  | { tipo: "nao-achou" }
  | { tipo: "fora-do-ar"; motivo: "sem-token" | "plano" | "limite" | "falha" };

/** a brapi atualiza o preço a cada 30 min no plano gratuito: guardar mais que isso não ajuda */
export const GUARDAR_POR_SEGUNDOS = 1800;
/** as velas semanais mudam uma vez por pregão, e o preço de agora vem do outro pedido */
export const GUARDAR_HISTORICO_POR_SEGUNDOS = 6 * 3600;
/** o plano recusou todas as formas do histórico: tenta de novo depois disso */
const ESPERA_DEPOIS_DA_RECUSA = 6 * 3600 * 1000;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export function criarBuscaDeCotacao(deps: { fetch?: Fetch; agora?: () => Date } = {}) {
  const buscarNaRede: Fetch = deps.fetch ?? ((url, init) => fetch(url, init));
  const agora = deps.agora ?? (() => new Date());
  // a primeira forma que o plano aceitou (por processo)
  let primeiraForma = 0;
  let primeiraFormaDoHistorico = 0;
  let historicoRecusadoAte = 0;

  /** as velas da série longa; null = o plano recusou, a rede caiu ou a resposta não serve */
  async function buscarVelasDosAnos(codigo: string, headers: Record<string, string>): Promise<VelaDaBrapi[] | null> {
    if (agora().getTime() < historicoRecusadoAte) return null;
    for (let forma = primeiraFormaDoHistorico; forma < FORMAS_DO_HISTORICO.length; forma++) {
      let resposta: Response;
      try {
        resposta = await buscarNaRede(`${BRAPI_URL}/${encodeURIComponent(codigo)}?${FORMAS_DO_HISTORICO[forma]}`, {
          headers,
          signal: AbortSignal.timeout(10_000),
          next: { revalidate: GUARDAR_HISTORICO_POR_SEGUNDOS },
        });
      } catch {
        return null;
      }
      if (resposta.status === 403) continue;
      if (!resposta.ok) return null;
      try {
        const corpo = (await resposta.json()) as { results?: AcaoDaBrapi[] };
        primeiraFormaDoHistorico = forma;
        const velas = corpo.results?.[0]?.historicalDataPrice;
        return Array.isArray(velas) && velas.length > 0 ? velas : null;
      } catch {
        return null;
      }
    }
    // nenhuma forma passou: o plano não tem histórico longo
    primeiraFormaDoHistorico = 0;
    historicoRecusadoAte = agora().getTime() + ESPERA_DEPOIS_DA_RECUSA;
    return null;
  }

  return async function buscarCotacao(codigo: string, opcoes: { token?: string } = {}): Promise<ResultadoDaBusca> {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
    // em paralelo com o primeiro: só é lido se a ação existir
    const velasDosAnos = buscarVelasDosAnos(codigo, headers);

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
      if (!acao) return { tipo: "nao-achou" };
      const anos = await velasDosAnos;
      const dados = dadosDaBrapi(acao, codigo, agora(), anos);
      if (!dados) return { tipo: "nao-achou" };
      return {
        tipo: "achou",
        dados,
        historico: { diario: pontosDasVelas(acao.historicalDataPrice), semanal: anos ? pontosDasVelas(anos) : null },
      };
    }
    return { tipo: "fora-do-ar", motivo: "plano" };
  };
}

/* ---------- o navegador pedindo à rota do site ---------- */

/** o corpo da 200 da rota: os números da calculadora e, junto, o histórico do gráfico */
export type CorpoDaCotacao = DadosDaAcao & { historico: HistoricoDePreco };

export type RespostaDaRota =
  | { tipo: "achou"; dados: DadosDaAcao; historico: HistoricoDePreco | null }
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
    const corpo = (await resposta.json()) as (DadosDaAcao & { historico?: unknown }) | null;
    if (typeof corpo?.preco !== "number" || typeof corpo.codigo !== "string") return { tipo: "fora-do-ar" };
    const { historico, ...dados } = corpo;
    return { tipo: "achou", dados, historico: lerHistorico(historico) };
  } catch {
    return opcoes.signal?.aborted ? { tipo: "cancelado" } : { tipo: "fora-do-ar" };
  }
}
