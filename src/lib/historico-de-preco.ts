import type { PeriodoDoPreco } from "@/domain/analise-acao";
import type { VelaDaBrapi } from "@/domain/dados-da-acao";

/*
  O histórico de preço do gráfico da calculadora de análise de ações: as velas
  da brapi viram pontos [dia, fechamento], e cada período da nota escolhe a
  série que tem e o pedaço dela.

  Duas séries, dos dois pedidos da busca (src/lib/cotacao-b3.ts):
  - a DIÁRIA, dos últimos 3 meses (vem no pedido dos fundamentos, todo plano);
  - a SEMANAL, desde o primeiro pregão que a fonte tem (o segundo pedido; o
    plano gratuito recusa, e ela fica null).
  30 dias e 3 meses usam a diária; 1 ano em diante, a semanal.

  O fechamento é o que a bolsa mostrou no dia, corrigido só pelos
  desdobramentos (o "close" da brapi): é o preço que a pessoa reconhece. A
  valorização da nota conta os proventos (o fechamento ajustado) e, por isso,
  pode ser maior que a subida da linha; a tela diz.

  Puro e testado (historico-de-preco.test.ts).
*/

/** [dia "AAAA-MM-DD", fechamento] */
export type PontoDoPreco = [dia: string, fechamento: number];

export interface HistoricoDePreco {
  /** um ponto por pregão, dos últimos 3 meses */
  diario: PontoDoPreco[];
  /** um ponto por semana, desde o começo da série; null = o plano da fonte não deu */
  semanal: PontoDoPreco[] | null;
}

const DIA = 86_400_000;
/** a janela de cada período, em dias; null = desde o primeiro ponto */
const DIAS_DO_PERIODO: Record<PeriodoDoPreco, number | null> = {
  "30d": 30,
  "3m": 91,
  "1a": 365,
  "5a": Math.round(5 * 365.25),
  "10a": Math.round(10 * 365.25),
  tudo: null,
};
/** a série pode começar até um tanto depois do início da janela (feriado; vela semanal) */
const FOLGA = { diaria: 7, semanal: 31 };

function numero(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** as velas → pontos, do mais antigo pro mais novo, um por dia, sem preço zero ou faltando */
export function pontosDasVelas(
  velas: readonly VelaDaBrapi[] | null | undefined,
): PontoDoPreco[] {
  const porDia = new Map<string, number>();
  for (const v of velas ?? []) {
    const data = numero(v.date);
    const fechamento = numero(v.close);
    if (data === null || fechamento === null || fechamento <= 0) continue;
    porDia.set(
      new Date(data * 1000).toISOString().slice(0, 10),
      Math.round(fechamento * 100) / 100,
    );
  }
  return [...porDia].sort((a, b) => a[0].localeCompare(b[0]));
}

const diaEmMs = (dia: string) => Date.parse(`${dia}T00:00:00Z`);

/**
 * Os pontos do gráfico de um período: o pedaço da série, com o preço de agora
 * no fim (a vela de hoje pode ainda não ter chegado). null quando a série não
 * cobre o período (começa bem depois do início dele) ou dá menos de 2 pontos.
 */
export function pontosDoPeriodo(
  historico: HistoricoDePreco,
  periodo: PeriodoDoPreco,
  agora: { preco: number; dia: string },
): PontoDoPreco[] | null {
  const diaria = periodo === "30d" || periodo === "3m";
  const serie = diaria ? historico.diario : historico.semanal;
  if (!serie || serie.length === 0) return null;

  const dias = DIAS_DO_PERIODO[periodo];
  const fim = diaEmMs(agora.dia);
  const inicio = dias === null ? -Infinity : fim - dias * DIA;
  const pedaco = serie.filter(
    ([dia]) => diaEmMs(dia) >= inicio && dia <= agora.dia,
  );
  const primeiro = pedaco[0];
  if (!primeiro) return null;
  const folga = (diaria ? FOLGA.diaria : FOLGA.semanal) * DIA;
  if (dias !== null && diaEmMs(primeiro[0]) > inicio + folga) return null;

  const ultimo = pedaco[pedaco.length - 1]!;
  // a vela de hoje (ou a da semana) já está: o preço de agora toma o lugar do fechamento dela
  if (
    ultimo[0] === agora.dia ||
    (!diaria && fim - diaEmMs(ultimo[0]) < 7 * DIA)
  ) {
    pedaco[pedaco.length - 1] = [
      ultimo[0] === agora.dia ? ultimo[0] : agora.dia,
      agora.preco,
    ];
  } else {
    pedaco.push([agora.dia, agora.preco]);
  }
  return pedaco.length >= 2 ? pedaco : null;
}

/** os períodos que o histórico consegue desenhar (pra dizer na tela os que ficaram sem gráfico) */
export function periodosComGrafico(
  historico: HistoricoDePreco,
  periodos: readonly PeriodoDoPreco[],
  agora: { preco: number; dia: string },
): Set<PeriodoDoPreco> {
  return new Set(
    periodos.filter((p) => pontosDoPeriodo(historico, p, agora) !== null),
  );
}

/** do navegador: confere o que a rota mandou; null se não parece histórico */
export function lerHistorico(valor: unknown): HistoricoDePreco | null {
  if (typeof valor !== "object" || valor === null) return null;
  const { diario, semanal } = valor as Record<string, unknown>;
  const serie = (v: unknown): PontoDoPreco[] | null =>
    Array.isArray(v) &&
    v.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        typeof p[0] === "string" &&
        typeof p[1] === "number",
    )
      ? (v as PontoDoPreco[])
      : null;
  const d = serie(diario);
  if (!d) return null;
  return { diario: d, semanal: semanal === null ? null : serie(semanal) };
}
