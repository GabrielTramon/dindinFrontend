import { API_URL } from "./api";

/*
  O filtro da calculadora de análise de ações: GET /bolsa/notas da API
  (pública, sem sessão), a nota de cada ação da última varredura da bolsa —
  a mesma que o alerta de ações usa. Só código, nome, nota e DY: a API não
  devolve os números crus da fonte.

  A varredura só tem 30 dias, 3 meses e 1 ano (os períodos de anos são só da
  calculadora, pela busca de uma ação).
*/

export type PeriodoDoFiltro = "30d" | "3m" | "1a";
export type ObjetivoDoFiltro = "dividendos" | "valorizacao";

export interface NotaDaBolsa {
  codigo: string;
  nome: string | null;
  /** inteira, de 0 a 100 */
  nota: number;
  /** em %; null = a fonte não trouxe */
  dy: number | null;
}

export interface NotasDaBolsa {
  /** o pregão da varredura ("AAAA-MM-DD"); null = nenhuma ainda */
  data: string | null;
  cdi: number | null;
  ipca: number | null;
  /** da maior nota pra menor */
  acoes: NotaDaBolsa[];
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const ehNumeroOuNull = (v: unknown) =>
  v === null || (typeof v === "number" && Number.isFinite(v));

function ehNota(v: unknown): v is NotaDaBolsa {
  if (typeof v !== "object" || v === null) return false;
  const a = v as Record<string, unknown>;
  return (
    typeof a.codigo === "string" &&
    (a.nome === null || typeof a.nome === "string") &&
    typeof a.nota === "number" &&
    Number.isFinite(a.nota) &&
    ehNumeroOuNull(a.dy)
  );
}

/** confere a resposta; null se não parece a lista */
export function lerNotasDaBolsa(corpo: unknown): NotasDaBolsa | null {
  if (typeof corpo !== "object" || corpo === null) return null;
  const c = corpo as Record<string, unknown>;
  if (
    !(c.data === null || typeof c.data === "string") ||
    !ehNumeroOuNull(c.cdi) ||
    !ehNumeroOuNull(c.ipca)
  )
    return null;
  if (!Array.isArray(c.acoes) || !c.acoes.every(ehNota)) return null;
  return {
    data: c.data,
    cdi: c.cdi as number | null,
    ipca: c.ipca as number | null,
    acoes: c.acoes,
  };
}

export type RespostaDasNotas =
  | { tipo: "ok"; notas: NotasDaBolsa }
  | { tipo: "fora-do-ar" }
  | { tipo: "cancelado" };

/** GET /bolsa/notas, do navegador; nunca lança */
export async function pedirNotasDaBolsa(
  objetivo: ObjetivoDoFiltro,
  periodo: PeriodoDoFiltro,
  opcoes: { fetch?: Fetch; signal?: AbortSignal } = {},
): Promise<RespostaDasNotas> {
  const buscarNaRede: Fetch = opcoes.fetch ?? ((url, init) => fetch(url, init));
  try {
    const resposta = await buscarNaRede(
      `${API_URL}/bolsa/notas?objetivo=${objetivo}&periodo=${periodo}`,
      {
        signal: opcoes.signal,
        headers: { Accept: "application/json" },
      },
    );
    if (!resposta.ok) return { tipo: "fora-do-ar" };
    const notas = lerNotasDaBolsa(await resposta.json());
    return notas ? { tipo: "ok", notas } : { tipo: "fora-do-ar" };
  } catch {
    return opcoes.signal?.aborted
      ? { tipo: "cancelado" }
      : { tipo: "fora-do-ar" };
  }
}
