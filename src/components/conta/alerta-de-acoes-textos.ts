import { REGUA, type Objetivo, type PeriodoDoPreco, type Veredito } from "@/domain/analise-acao";
import type { VarreduraApi } from "@/lib/api-alertas";

/*
  As frases e a conferência da tela do alerta de ações (/conta/alertas). Toda
  frase mora aqui, nunca no componente: é aqui que os testes leem.

  As mensagens de erro das notas são as mesmas da API (validarConfig do
  módulo alertas): conferir no navegador só poupa a ida, não muda a regra.
*/

export const ERRO_NOTA = "A nota vai de 0 a 100, sem casas.";
export const ERRO_FAIXA = "A nota máxima precisa ser igual ou maior que a mínima.";

export const NOME_DO_OBJETIVO: Record<Objetivo, string> = {
  dividendos: "Dividendos",
  valorizacao: "Valorização",
};

/** o alerta só oferece 30 dias, 3 meses e 1 ano (a varredura não pede a série de anos); os outros nomes estão aqui pelo tipo */
export const NOME_DO_PERIODO: Record<PeriodoDoPreco, string> = {
  "30d": "30 dias",
  "3m": "3 meses",
  "1a": "1 ano",
  "5a": "5 anos",
  "10a": "10 anos",
  tudo: "toda a história",
};

/** os nomes do veredito da calculadora */
export const NOME_DO_VEREDITO: Record<Veredito, string> = {
  evitar: "Evitar",
  aguardar: "Aguardar",
  boa: "Boa oportunidade",
};

const { aguardarDesde, boaDesde } = REGUA.veredito;

/** a régua do veredito, pra quem escolhe a faixa: os números vêm da calculadora */
export const AJUDA_DA_FAIXA = `A partir de ${boaDesde} a calculadora chama de \u201cBoa oportunidade\u201d; de ${aguardarDesde} a ${boaDesde - 1}, \u201cAguardar\u201d.`;

/** "72" → 72; vazio, com casas, negativo ou acima de 100 → null */
export function lerNota(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^\d{1,3}$/.test(limpo)) return null;
  const nota = Number(limpo);
  return nota <= 100 ? nota : null;
}

export interface ErrosDaFaixa {
  notaMinima?: string;
  notaMaxima?: string;
}

/** O erro de cada campo da faixa; vazio = dá pra mandar. */
export function errosDaFaixa(textos: { notaMinima: string; notaMaxima: string }): ErrosDaFaixa {
  const minima = lerNota(textos.notaMinima);
  const maxima = lerNota(textos.notaMaxima);
  const erros: ErrosDaFaixa = {};
  if (minima === null) erros.notaMinima = ERRO_NOTA;
  if (maxima === null) erros.notaMaxima = ERRO_NOTA;
  else if (minima !== null && maxima < minima) erros.notaMaxima = ERRO_FAIXA;
  return erros;
}

/** "2026-12-10" → "10/12/2026" */
export function dataCurta(iso: string): string {
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

const porcento = (valor: number) =>
  `${valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

/**
 * "Pelo fechamento de 10/12/2026, 2 das 161 ações com nota estão na sua faixa."
 * Nenhuma, uma ou várias: a frase acompanha.
 */
export function fraseDaVarredura(v: Pick<VarreduraApi, "data" | "comNota" | "naFaixa">): string {
  const dia = `Pelo fechamento de ${dataCurta(v.data)}`;
  const n = v.naFaixa.length;
  // nos primeiros dias o rodízio ainda está buscando os dados da bolsa
  if (v.comNota === 0) return `${dia}, nenhuma ação teve nota ainda.`;
  if (v.comNota === 1) return `${dia}, a única ação com nota ${n === 0 ? "não está" : "está"} na sua faixa.`;
  if (n === 0) return `${dia}, nenhuma das ${v.comNota} ações com nota está na sua faixa.`;
  return `${dia}, ${n} das ${v.comNota} ações com nota ${n === 1 ? "está" : "estão"} na sua faixa.`;
}

/** "Na régua do dia: CDI de 14,90% ao ano e IPCA de 4,46% em 12 meses." (sem os dois: null) */
export function fraseDaRegua(v: Pick<VarreduraApi, "cdi" | "ipca">): string | null {
  const partes: string[] = [];
  if (v.cdi !== null) partes.push(`CDI de ${porcento(v.cdi)} ao ano`);
  if (v.ipca !== null) partes.push(`IPCA de ${porcento(v.ipca)} em 12 meses`);
  return partes.length === 0 ? null : `Na régua do dia: ${partes.join(" e ")}.`;
}

/** "nota de 65 a 100, dividendos, 1 ano" — a faixa como o e-mail fala */
export function resumoDaFaixa(e: { notaMinima: number; notaMaxima: number; objetivo: Objetivo; periodo: PeriodoDoPreco }): string {
  return `nota de ${e.notaMinima} a ${e.notaMaxima}, ${NOME_DO_OBJETIVO[e.objetivo].toLowerCase()}, ${NOME_DO_PERIODO[e.periodo]}`;
}
