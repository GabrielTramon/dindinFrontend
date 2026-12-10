/*
  A nota da calculadora de análise de ações (/calculadoras/analise-de-acoes):
  quatro pilares de 25 pontos (desconto de preço, P/L, ROE e saúde financeira)
  somados numa nota de 0 a 100, e o veredito que sai dela.

  Fica FORA do src/domain de propósito: tudo o que mora lá vai pro motor do
  backend (`yarn motor:sync`), e esta conta só roda no site. É a mesma ideia
  dos filtros da carteira. Pura e testada (nota.test.ts).

  As réguas ficam em REGUA, num literal só, com o porquê de cada número. O
  pedido do dono (10/12/2026) definiu o que vale nota cheia e o que zera; o
  meio do caminho (as linhas retas entre um e outro, as faixas do veredito)
  foi proposta aceita no mesmo dia.

  Porcentagens chegam como a pessoa digita (18 = 18%), não como fração.
*/

export type Objetivo = "dividendos" | "valorizacao";
export type PeriodoDoPreco = "30d" | "3m" | "1a";
export type ChavePilar = "desconto" | "preco" | "eficiencia" | "saude";
export type Veredito = "evitar" | "aguardar" | "boa";

export interface EntradaAnalise {
  objetivo: Objetivo;
  /** banco ou seguradora: a dívida é a matéria-prima do negócio e sai da nota */
  bancoOuSeguradora: boolean;
  periodo: PeriodoDoPreco;
  precoAtual?: number;
  minima?: number;
  maxima?: number;
  /** quanto o preço subiu (ou caiu, negativo) no período, em % */
  valorizacao?: number;
  pl?: number;
  /** em % */
  roe?: number;
  /** dívida líquida ÷ EBITDA; negativa = mais caixa que dívida */
  dividaEbitda?: number;
  /** dividend yield, em % */
  dy?: number;
}

export type CampoAnalise = "precoAtual" | "minima" | "maxima" | "valorizacao" | "pl" | "roe" | "dividaEbitda" | "dy";

export const REGUA = {
  /** cada um dos 4 pilares vale isto; a nota vai de 0 a 100 */
  maximoPorPilar: 25,
  pl: {
    /** a faixa do pedido: P/L entre 5 e 15 leva a nota cheia */
    ideal: { de: 5, ate: 15 },
    /**
     * Abaixo de 5 a ação parece baratíssima, mas é onde mora o lucro que não se
     * repete (a venda de um prédio, um crédito tributário). Leva quase tudo, com
     * alerta: barato demais não pode valer mais que o razoável.
     */
    abaixoDoIdeal: 20,
    /** acima de 15 perde 1 ponto por unidade: P/L 20 = 20, 30 = 10, 40 = 0 */
    zeraEm: 40,
  },
  roe: {
    /** o pedido: ROE acima de 15% leva a nota cheia; de 0 a 15, linha reta */
    cheioEm: 15,
    /** acima disso o ROE costuma vir de patrimônio pequeno ou de lucro pontual */
    alertaAcima: 40,
  },
  /** a saúde é a soma de duas metades (dívida + DY, ou dívida + tendência) */
  divida: {
    /** o pedido: dívida abaixo de 2,5x o EBITDA é saudável */
    cheioAte: 2.5,
    /** de 2,5x a 4x cai em linha reta; 4x é onde o mercado costuma ver aperto */
    zeraEm: 4,
  },
  dy: {
    /** o pedido: DY acima de 6% leva a metade cheia; de 0 a 6, linha reta */
    cheioEm: 6,
    /** acima disso costuma ser dividendo extraordinário ou preço que despencou */
    alertaAcima: 12,
  },
  /**
   * Tendência (foco em valorização): a valorização do período numa régua do
   * tamanho do período. Subir 10% em 30 dias é muito mais que subir 10% em um
   * ano. Com +escala, metade cheia; com −escala, zero; parado, a metade da metade.
   */
  tendencia: { "30d": 5, "3m": 10, "1a": 20 } satisfies Record<PeriodoDoPreco, number>,
  /**
   * Com o corte em 65, empresa com prejuízo (P/L ou ROE ≤ 0) nunca chega a
   * "Boa oportunidade": o máximo dela é 62,5 (o pilar zerado, o desconto pela
   * metade e os outros dois cheios). Há teste.
   */
  veredito: { aguardarDesde: 40, boaDesde: 65 },
} as const;

const METADE = REGUA.maximoPorPilar / 2;

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** P/L → 0 a 25. Negativo (prejuízo) ou zero zera. */
export function pontosDoPL(pl: number): number {
  const { ideal, abaixoDoIdeal, zeraEm } = REGUA.pl;
  if (pl <= 0) return 0;
  if (pl < ideal.de) return abaixoDoIdeal;
  if (pl <= ideal.ate) return REGUA.maximoPorPilar;
  return REGUA.maximoPorPilar * limitar((zeraEm - pl) / (zeraEm - ideal.ate), 0, 1);
}

/** ROE (em %) → 0 a 25. */
export function pontosDoROE(roe: number): number {
  if (roe <= 0) return 0;
  return REGUA.maximoPorPilar * Math.min(1, roe / REGUA.roe.cheioEm);
}

/**
 * Onde o preço está entre a máxima e a mínima do período: 1 na mínima, 0 na
 * máxima. Fora da faixa, fica no limite. Mínima igual à máxima não diz nada:
 * fica no meio.
 */
export function posicaoNaFaixa(atual: number, minima: number, maxima: number): number {
  if (maxima <= minima) return 0.5;
  return limitar((maxima - atual) / (maxima - minima), 0, 1);
}

/**
 * Desconto → 0 a 25. "Desde que os fundamentos sejam bons": a posição na faixa
 * vale inteira só com P/L e ROE cheios, e na proporção deles abaixo disso. Ação
 * barata com prejuízo não ganha ponto por estar barata.
 */
export function pontosDoDesconto(posicao: number, fatorFundamentos: number): number {
  return REGUA.maximoPorPilar * posicao * fatorFundamentos;
}

/** (P/L + ROE) ÷ 50: de 0 a 1, o quanto os fundamentos sustentam o desconto */
export function fatorDosFundamentos(pontosPL: number, pontosROE: number): number {
  return (pontosPL + pontosROE) / (2 * REGUA.maximoPorPilar);
}

/** Dívida líquida/EBITDA → 0 a 12,5 (uma metade da saúde). */
export function pontosDaDivida(divida: number): number {
  const { cheioAte, zeraEm } = REGUA.divida;
  if (divida <= cheioAte) return METADE;
  return METADE * limitar((zeraEm - divida) / (zeraEm - cheioAte), 0, 1);
}

/** DY (em %) → 0 a 12,5 (a outra metade, no foco em dividendos). */
export function pontosDoDY(dy: number): number {
  if (dy <= 0) return 0;
  return METADE * Math.min(1, dy / REGUA.dy.cheioEm);
}

/** Valorização do período (em %) → 0 a 12,5 (a outra metade, no foco em valorização). */
export function pontosDaTendencia(valorizacao: number, periodo: PeriodoDoPreco): number {
  const escala = REGUA.tendencia[periodo];
  return METADE * limitar((valorizacao + escala) / (2 * escala), 0, 1);
}

export function vereditoDaNota(nota: number): Veredito {
  if (nota >= REGUA.veredito.boaDesde) return "boa";
  if (nota >= REGUA.veredito.aguardarDesde) return "aguardar";
  return "evitar";
}

export interface ConferenciaDaEntrada {
  /** os campos obrigatórios ainda vazios, na ordem da tela */
  faltam: CampoAnalise[];
  /** campo → o que está errado nele */
  erros: Partial<Record<CampoAnalise, string>>;
}

/** sem eles não há nota: os outros campos, vazios, só zeram a parte deles */
export const CAMPOS_OBRIGATORIOS = ["precoAtual", "minima", "maxima", "pl", "roe"] as const satisfies readonly CampoAnalise[];

export function conferirEntrada(e: EntradaAnalise): ConferenciaDaEntrada {
  const faltam: CampoAnalise[] = CAMPOS_OBRIGATORIOS.filter((c) => e[c] === undefined);
  const erros: ConferenciaDaEntrada["erros"] = {};
  for (const c of ["precoAtual", "minima", "maxima"] as const) {
    const v = e[c];
    if (v !== undefined && v <= 0) erros[c] = "Precisa ser maior que zero.";
  }
  if (!erros.minima && !erros.maxima && e.minima !== undefined && e.maxima !== undefined && e.minima > e.maxima) {
    erros.maxima = "A máxima precisa ser igual ou maior que a mínima.";
  }
  if (e.dy !== undefined && e.dy < 0) erros.dy = "O DY não pode ser negativo.";
  return { faltam, erros };
}

export interface ParteDaSaude {
  chave: "divida" | "dy" | "tendencia";
  pontos: number;
  maximo: number;
  /** o campo ficou vazio: a parte vale 0 */
  vazia: boolean;
}

export interface PilarDaNota {
  chave: ChavePilar;
  /** a conta exata (é ela que dá o tamanho da barra) */
  pontos: number;
  /** inteiro; os quatro somam exatamente a nota */
  pontosNaTela: number;
  maximo: number;
}

export interface ResultadoAnalise {
  /** inteiro de 0 a 100 */
  nota: number;
  veredito: Veredito;
  /** na ordem da tela: desconto, P/L, ROE, saúde */
  pilares: PilarDaNota[];
  /** as partes da saúde: dívida + DY/tendência, ou só uma delas (banco) */
  saude: ParteDaSaude[];
  /** 1 na mínima, 0 na máxima */
  posicao: number;
  fatorFundamentos: number;
  /** o preço digitado ficou fora da faixa e a conta usou o limite */
  precoForaDaFaixa: "abaixo" | "acima" | null;
  /** mínima igual à máxima: a posição ficou no meio */
  faixaSemAmplitude: boolean;
}

/** A nota, ou null enquanto falta campo obrigatório ou há erro (a tela diz qual). */
export function analisarAcao(e: EntradaAnalise): ResultadoAnalise | null {
  const { faltam, erros } = conferirEntrada(e);
  if (faltam.length > 0 || Object.keys(erros).length > 0) return null;
  // conferirEntrada garante os obrigatórios
  const atual = e.precoAtual as number;
  const minima = e.minima as number;
  const maxima = e.maxima as number;

  const pl = pontosDoPL(e.pl as number);
  const roe = pontosDoROE(e.roe as number);
  const fator = fatorDosFundamentos(pl, roe);
  const posicao = posicaoNaFaixa(atual, minima, maxima);
  const desconto = pontosDoDesconto(posicao, fator);

  const saude = partesDaSaude(e);
  const pontosSaude = saude.reduce((s, p) => s + p.pontos, 0);

  const exatos = [desconto, pl, roe, pontosSaude];
  const nota = Math.round(exatos.reduce((s, v) => s + v, 0));
  const naTela = inteirosQueSomam(exatos, nota);
  const chaves: ChavePilar[] = ["desconto", "preco", "eficiencia", "saude"];

  return {
    nota,
    veredito: vereditoDaNota(nota),
    pilares: chaves.map((chave, i) => ({
      chave,
      pontos: exatos[i],
      pontosNaTela: naTela[i],
      maximo: REGUA.maximoPorPilar,
    })),
    saude,
    posicao,
    fatorFundamentos: fator,
    precoForaDaFaixa: maxima > minima ? (atual < minima ? "abaixo" : atual > maxima ? "acima" : null) : null,
    faixaSemAmplitude: maxima <= minima,
  };
}

/**
 * Saúde: a dívida é uma metade; a outra é o DY (dividendos) ou a tendência
 * (valorização). Banco ou seguradora tira a dívida, e a outra parte passa a
 * valer o pilar inteiro. Campo vazio vale 0 — falta de dado nunca sobe a nota.
 */
function partesDaSaude(e: EntradaAnalise): ParteDaSaude[] {
  const banco = e.bancoOuSeguradora;
  const maximoDaOutra = banco ? REGUA.maximoPorPilar : METADE;
  const escala = maximoDaOutra / METADE;

  const outra: ParteDaSaude =
    e.objetivo === "dividendos"
      ? {
          chave: "dy",
          pontos: e.dy === undefined ? 0 : pontosDoDY(e.dy) * escala,
          maximo: maximoDaOutra,
          vazia: e.dy === undefined,
        }
      : {
          chave: "tendencia",
          pontos: e.valorizacao === undefined ? 0 : pontosDaTendencia(e.valorizacao, e.periodo) * escala,
          maximo: maximoDaOutra,
          vazia: e.valorizacao === undefined,
        };

  if (banco) return [outra];
  const divida: ParteDaSaude = {
    chave: "divida",
    pontos: e.dividaEbitda === undefined ? 0 : pontosDaDivida(e.dividaEbitda),
    maximo: METADE,
    vazia: e.dividaEbitda === undefined,
  };
  return [divida, outra];
}

/**
 * Arredonda cada valor pra inteiro de modo que a soma dê `total` (maior resto):
 * a nota e os pilares na tela fecham na conta de quem soma de cabeça.
 */
export function inteirosQueSomam(valores: number[], total: number): number[] {
  const pisos = valores.map((v) => Math.floor(v + 1e-9));
  let falta = total - pisos.reduce((s, v) => s + v, 0);
  const ordem = valores
    .map((v, i) => ({ i, resto: v - pisos[i] }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  const resultado = [...pisos];
  for (const { i } of ordem) {
    if (falta <= 0) break;
    resultado[i] += 1;
    falta -= 1;
  }
  return resultado;
}
