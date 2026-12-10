/*
  O CDI e a inflação de hoje, no Banco Central, pra régua da calculadora de
  análise de ações: o ROE é comparado com o CDI e o DY com o juro real (o CDI
  descontada a inflação). Quem pede é o servidor do site, ao montar a página
  (/calculadoras/analise-de-acoes, refeita uma vez por dia): o navegador não
  fala com o Banco Central.

  A API SGS é pública, sem chave:

    https://api.bcb.gov.br/dados/serie/bcdata.sgs.{código}/dados/ultimos/1?formato=json
    → [{"data":"09/12/2026","valor":"13.65"}]   (valor em %, como texto)

  - 4389 = CDI anualizado, base 252, em % ao ano (um por dia útil);
  - 13522 = IPCA acumulado em 12 meses, em % (um por mês, datado no dia 1º).

  O backend (módulo indices) também busca o CDI e o IPCA, mas as rotas dele
  pedem conta, e a calculadora é aberta. As séries daqui são outras: lá o CDI
  do dia (12) e o IPCA do mês (433), que a carteira acumula; aqui, os números
  já prontos pra comparar.

  Cada série é buscada sozinha e pode faltar sozinha (null): sem o CDI, a régua
  do ROE volta pra fixa; sem a inflação, a do DY. O fetch é injetado: os testes
  nunca batem no Banco Central de verdade.
*/

export interface PontoDoBcb {
  /** em % */
  valor: number;
  /** "AAAA-MM-DD"; no IPCA, o dia 1º do mês */
  em: string;
}

export interface JurosDeReferencia {
  cdi: PontoDoBcb | null;
  ipca: PontoDoBcb | null;
}

export const SERIES_DO_BCB = { cdi: 4389, ipca: 13522 } as const;

/** o CDI muda uma vez por dia útil e o IPCA uma vez por mês: guardar um dia basta */
export const GUARDAR_JUROS_POR_SEGUNDOS = 86_400;

const BASE = "https://api.bcb.gov.br/dados/serie";
const TEMPO_LIMITE_MS = 10_000;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export function urlDaSerie(serie: keyof typeof SERIES_DO_BCB): string {
  return `${BASE}/bcdata.sgs.${SERIES_DO_BCB[serie]}/dados/ultimos/1?formato=json`;
}

/** "09/12/2026" → "2026-12-09"; null quando não é uma data do calendário */
function dataDoBcb(texto: unknown): string | null {
  const m = typeof texto === "string" ? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim()) : null;
  if (!m) return null;
  const [, dia, mes, ano] = m;
  const data = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia)));
  const confere =
    data.getUTCFullYear() === Number(ano) && data.getUTCMonth() === Number(mes) - 1 && data.getUTCDate() === Number(dia);
  return confere ? `${ano}-${mes}-${dia}` : null;
}

/** "13.65" → 13.65; "-0.32" → -0.32; null quando não é número */
function porcentagemDoBcb(texto: unknown): number | null {
  if (typeof texto !== "string" || !/^-?\d+(\.\d+)?$/.test(texto.trim())) return null;
  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
}

/** A resposta da SGS → o ponto mais novo; null se veio fora do formato. */
export function pontoMaisNovo(corpo: unknown): PontoDoBcb | null {
  if (!Array.isArray(corpo)) return null;
  let maisNovo: PontoDoBcb | null = null;
  for (const item of corpo) {
    const { data, valor } = (item ?? {}) as { data?: unknown; valor?: unknown };
    const em = dataDoBcb(data);
    const v = porcentagemDoBcb(valor);
    if (em === null || v === null) continue;
    if (!maisNovo || em > maisNovo.em) maisNovo = { valor: v, em };
  }
  return maisNovo;
}

export function criarBuscaDeJuros(deps: { fetch?: Fetch } = {}) {
  const buscarNaRede: Fetch = deps.fetch ?? ((url, init) => fetch(url, init));

  async function buscarSerie(serie: keyof typeof SERIES_DO_BCB): Promise<PontoDoBcb | null> {
    try {
      const resposta = await buscarNaRede(urlDaSerie(serie), {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
        // o cache de dados do Next guarda a resposta 200 por um dia
        next: { revalidate: GUARDAR_JUROS_POR_SEGUNDOS },
      });
      if (!resposta.ok) return null;
      return pontoMaisNovo(await resposta.json());
    } catch {
      return null;
    }
  }

  return async function buscarJuros(): Promise<JurosDeReferencia> {
    const [cdi, ipca] = await Promise.all([buscarSerie("cdi"), buscarSerie("ipca")]);
    // CDI zero ou negativo não serve de régua (a conta divide por ele)
    return { cdi: cdi && cdi.valor > 0 ? cdi : null, ipca };
  };
}
