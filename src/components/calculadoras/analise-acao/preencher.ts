import type { DadosDaAcao } from "@/lib/cotacao-b3";
import { formatarDecimal } from "@/lib/decimal";
import type { CampoAnalise, Objetivo, PeriodoDoPreco } from "./nota";

/*
  O que a busca pelo código põe nos campos da calculadora. Os números viram o
  texto que a pessoa veria se tivesse digitado ("40,5", "-80"), e o que a
  busca não trouxe fica VAZIO: buscar outra ação nunca deixa um número da
  anterior pra trás.
*/

export type TextosDosCampos = Record<CampoAnalise, string>;

const CASAS: Record<CampoAnalise, number> = {
  precoAtual: 2,
  minima: 2,
  maxima: 2,
  valorizacao: 1,
  pl: 1,
  roe: 1,
  dividaEbitda: 2,
  dy: 1,
};

function texto(campo: CampoAnalise, valor: number | null | undefined): string {
  return valor === null || valor === undefined ? "" : formatarDecimal(valor, CASAS[campo]);
}

/** a mínima, a máxima e a valorização do período escolhido */
export function textosDaFaixa(
  dados: DadosDaAcao,
  periodo: PeriodoDoPreco,
): Pick<TextosDosCampos, "minima" | "maxima" | "valorizacao"> {
  const faixa = dados.periodos[periodo];
  return {
    minima: texto("minima", faixa?.minima),
    maxima: texto("maxima", faixa?.maxima),
    valorizacao: texto("valorizacao", faixa?.valorizacao),
  };
}

/** todos os campos, prontos pra tela */
export function textosDaCotacao(dados: DadosDaAcao, periodo: PeriodoDoPreco): TextosDosCampos {
  return {
    precoAtual: texto("precoAtual", dados.preco),
    ...textosDaFaixa(dados, periodo),
    pl: texto("pl", dados.pl),
    roe: texto("roe", dados.roe),
    dividaEbitda: texto("dividaEbitda", dados.dividaEbitda),
    dy: texto("dy", dados.dy),
  };
}

/** os campos que contam na nota (pro foco e o tipo de empresa de agora) e que a busca não trouxe */
export function camposSemDado(
  dados: DadosDaAcao,
  { periodo, objetivo, banco }: { periodo: PeriodoDoPreco; objetivo: Objetivo; banco: boolean },
): CampoAnalise[] {
  const faixa = dados.periodos[periodo];
  const faltam: CampoAnalise[] = [];
  if (!faixa) faltam.push("minima", "maxima");
  if (objetivo === "valorizacao" && (faixa?.valorizacao ?? null) === null) faltam.push("valorizacao");
  if (dados.pl === null) faltam.push("pl");
  if (dados.roe === null) faltam.push("roe");
  if (!banco && dados.dividaEbitda === null) faltam.push("dividaEbitda");
  if (objetivo === "dividendos" && dados.dy === null) faltam.push("dy");
  return faltam;
}
