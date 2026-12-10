import type { NotaDaBolsa, PeriodoDoFiltro } from "@/lib/api-bolsa";
import { lerDecimal } from "@/lib/decimal";
import { PERIODOS_DE_ANOS, type PeriodoDoPreco } from "./nota";

/*
  O filtro por nota e DY da calculadora (pedido do dono, 10/12/2026: "filtrar
  por nota da ação e por DY acima de X"). A lista vem pronta da API (a nota de
  cada ação da última varredura); aqui, o que a tela faz com ela: ler os dois
  campos, filtrar e ordenar. Puro e testado (filtro.test.ts).
*/

export type OrdemDoFiltro = "nota" | "dy";

/** a varredura não tem os períodos de anos: neles, o filtro usa 1 ano (e a tela diz) */
export function periodoDoFiltro(periodo: PeriodoDoPreco): PeriodoDoFiltro {
  return PERIODOS_DE_ANOS.has(periodo) ? "1a" : (periodo as PeriodoDoFiltro);
}

export interface CamposDoFiltro {
  /** vazio = sem mínimo */
  nota: string;
  dy: string;
}

export interface LeituraDoFiltro {
  notaMinima?: number;
  dyMinimo?: number;
  erros: Partial<Record<keyof CamposDoFiltro, string>>;
}

/** "70" → 70; vazio → sem mínimo; fora de 0–100 ou com casas é erro (a nota é inteira) */
export function lerCamposDoFiltro(campos: CamposDoFiltro): LeituraDoFiltro {
  const erros: LeituraDoFiltro["erros"] = {};
  // com o sinal: "-1" tem que virar erro, não 1
  const nota = lerDecimal(campos.nota, { negativo: true });
  const dy = lerDecimal(campos.dy, { negativo: true });
  if (
    campos.nota.trim() !== "" &&
    (nota === undefined || nota < 0 || nota > 100 || !Number.isInteger(nota))
  ) {
    erros.nota = "A nota vai de 0 a 100, sem casas.";
  }
  if (campos.dy.trim() !== "" && (dy === undefined || dy < 0))
    erros.dy = "O DY não pode ser negativo.";
  return {
    notaMinima: erros.nota ? undefined : nota,
    dyMinimo: erros.dy ? undefined : dy,
    erros,
  };
}

/**
 * As ações com nota a partir de `notaMinima` e DY a partir de `dyMinimo` (sem
 * DY informado, a ação sai quando há mínimo de DY), na ordem escolhida: nota
 * (a da API) ou DY, da maior pro menor; empate por código.
 */
export function filtrarNotas(
  acoes: readonly NotaDaBolsa[],
  {
    notaMinima,
    dyMinimo,
    ordem,
  }: { notaMinima?: number; dyMinimo?: number; ordem: OrdemDoFiltro },
): NotaDaBolsa[] {
  const passam = acoes.filter(
    (a) =>
      (notaMinima === undefined || a.nota >= notaMinima) &&
      (dyMinimo === undefined ||
        dyMinimo <= 0 ||
        (a.dy !== null && a.dy >= dyMinimo)),
  );
  const chave = (a: NotaDaBolsa) =>
    ordem === "nota" ? a.nota : (a.dy ?? -Infinity);
  return passam.sort(
    (a, b) =>
      chave(b) - chave(a) ||
      (ordem === "dy" ? b.nota - a.nota : 0) ||
      a.codigo.localeCompare(b.codigo),
  );
}
