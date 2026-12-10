import { dataNoFuso, FUSO_BRASIL } from "@/domain";
import { formatarDecimal } from "@/lib/decimal";
import {
  REGUA,
  type CampoAnalise,
  type ChavePilar,
  type EntradaAnalise,
  type PeriodoDoPreco,
  type ResultadoAnalise,
  type Veredito,
} from "./nota";

/*
  As frases da calculadora de análise de ações: os nomes, o veredito e o
  resumo (pontos fortes, alertas e o que ficou fora da nota). Toda frase da
  tela mora aqui, nunca no componente: é aqui que os testes leem.

  O veredito descreve os NÚMEROS dos campos (digitados ou trazidos pela busca
  do código), pelos critérios desta calculadora: o dindin não recomenda ação
  (regra do produto). Por isso cada frase cita o número que a gerou.
*/

export const NOME_DO_PILAR: Record<ChavePilar, string> = {
  desconto: "Desconto de preço",
  preco: "Preço justo (P/L)",
  eficiencia: "Eficiência (ROE)",
  saude: "Saúde financeira",
};

export const NOME_DA_PARTE: Record<"divida" | "dy" | "tendencia", string> = {
  divida: "Dívida",
  dy: "Dividend Yield",
  tendencia: "Tendência",
};

export const NOME_DO_CAMPO: Record<CampoAnalise, string> = {
  precoAtual: "preço atual",
  minima: "mínima",
  maxima: "máxima",
  valorizacao: "valorização no período",
  pl: "P/L",
  roe: "ROE",
  dividaEbitda: "Dívida Líquida/EBITDA",
  dy: "Dividend Yield",
};

/** "30 dias", "3 meses", "1 ano" */
export const NOME_DO_PERIODO: Record<PeriodoDoPreco, string> = {
  "30d": "30 dias",
  "3m": "3 meses",
  "1a": "1 ano",
};

export const VEREDITOS: Record<Veredito, { nome: string; frase: string }> = {
  evitar: {
    nome: "Evitar",
    frase: "Pelos números informados, os alertas pesam mais que os pontos fortes.",
  },
  aguardar: {
    nome: "Aguardar",
    frase: "Pelos números informados, a ação tem pontos bons e alertas na mesma medida.",
  },
  boa: {
    nome: "Boa oportunidade",
    frase: "Pelos números informados, a ação vai bem na maioria dos critérios desta calculadora.",
  },
};

/** "Preencha o preço atual, a mínima e o P/L: a nota aparece aqui na hora." */
export function textoDoQueFalta(faltam: CampoAnalise[]): string {
  const nomes = faltam.map(comArtigo);
  return `Preencha ${juntar(nomes)}: a nota aparece aqui na hora.`;
}

/** "Nota 72 de 100: Boa oportunidade. Desconto de preço 18 de 25, …" — o que o leitor de tela ouve */
export function resumoParaLeitor(r: ResultadoAnalise): string {
  const pilares = r.pilares.map((p) => `${NOME_DO_PILAR[p.chave]} ${p.pontosNaTela} de ${p.maximo}`);
  return `Nota ${r.nota} de 100: ${VEREDITOS[r.veredito].nome}. ${pilares.join(", ")}.`;
}

/** "18 de 25 · Dívida 12 de 12,5 + Dividend Yield 6 de 12,5" — a linha embaixo da barra da saúde */
export function detalheDaSaude(r: ResultadoAnalise): string {
  return r.saude
    .map((p) => `${NOME_DA_PARTE[p.chave]} ${num(p.pontos, 1)} de ${num(p.maximo, 1)}`)
    .join(" + ");
}

export interface ResumoDaAnalise {
  fortes: string[];
  alertas: string[];
  /** o que a pessoa digitou (ou deixou vazio) e não entrou na nota, e por quê */
  foraDaNota: string[];
  /** ajustes que a conta fez no que foi digitado */
  ajustes: string[];
}

export function resumoDaAnalise(e: EntradaAnalise, r: ResultadoAnalise): ResumoDaAnalise {
  const fortes: string[] = [];
  const alertas: string[] = [];
  const foraDaNota: string[] = [];
  const ajustes: string[] = [];
  const periodo = NOME_DO_PERIODO[e.periodo];

  // desconto: a frase diz se o preço está perto da mínima ou da máxima, e se os fundamentos seguram
  const desconto = r.pilares[0].pontos;
  const abaixoDaMaxima = e.maxima && e.precoAtual ? Math.max(0, (e.maxima - e.precoAtual) / e.maxima) * 100 : 0;
  if (desconto >= 0.8 * REGUA.maximoPorPilar) {
    fortes.push(`Preço ${pct(abaixoDaMaxima, 0)} abaixo da máxima de ${periodo}, mais perto da mínima, com P/L e ROE sustentando.`);
  } else if (r.posicao <= 0.25 && !r.faixaSemAmplitude) {
    alertas.push(`Preço perto da máxima de ${periodo}: só ${pct(abaixoDaMaxima, 0)} abaixo dela.`);
  } else if (r.posicao >= 0.5 && r.fatorFundamentos < 0.5) {
    alertas.push("O preço está mais perto da mínima, mas P/L e ROE fracos tiram o valor do desconto: ação barata pode estar barata por um motivo.");
  }

  // P/L
  const pl = e.pl as number;
  if (pl <= 0) {
    alertas.push(`P/L negativo (${num(pl, 1)}): a empresa teve prejuízo no último ano.`);
  } else if (pl < REGUA.pl.ideal.de) {
    alertas.push(`P/L de ${num(pl, 1)}, abaixo de ${REGUA.pl.ideal.de}: pode vir de um lucro que não se repete, como a venda de um imóvel. Confira antes de contar com ele.`);
  } else if (pl <= REGUA.pl.ideal.ate) {
    fortes.push(`P/L de ${num(pl, 1)}: na faixa de ${REGUA.pl.ideal.de} a ${REGUA.pl.ideal.ate}, um preço razoável pelo lucro.`);
  } else if (pl >= 30) {
    alertas.push(`P/L de ${num(pl, 1)}: o preço equivale a ${Math.round(pl)} anos do lucro de hoje.`);
  }

  // ROE
  const roe = e.roe as number;
  if (roe <= 0) {
    alertas.push(`ROE de ${pct(roe, 1)}: a empresa perdeu dinheiro sobre o patrimônio.`);
  } else if (roe >= REGUA.roe.cheioEm) {
    fortes.push(`ROE de ${pct(roe, 1)}: acima de ${REGUA.roe.cheioEm}%, a empresa gera bom lucro com o que tem.`);
    if (roe > REGUA.roe.alertaAcima) {
      alertas.push(`ROE acima de ${REGUA.roe.alertaAcima}% costuma vir de patrimônio pequeno ou de um lucro pontual: confira se ele se repete.`);
    }
  } else if (roe < 6) {
    alertas.push(`ROE de ${pct(roe, 1)}: baixo, a empresa rende pouco sobre o patrimônio.`);
  }

  // saúde: dívida
  if (e.bancoOuSeguradora) {
    if (e.dividaEbitda !== undefined) {
      foraDaNota.push("Dívida Líquida/EBITDA: em banco e seguradora a dívida é a matéria-prima do negócio, então não entra na nota.");
    }
  } else if (e.dividaEbitda === undefined) {
    foraDaNota.push("Dívida Líquida/EBITDA ficou vazia: a metade dela na saúde financeira valeu 0.");
  } else if (e.dividaEbitda <= 0) {
    fortes.push("Mais caixa que dívida (dívida líquida negativa).");
  } else if (e.dividaEbitda <= REGUA.divida.cheioAte) {
    fortes.push(`Dívida de ${vezes(e.dividaEbitda)} o EBITDA: abaixo de ${vezes(REGUA.divida.cheioAte)}.`);
  } else if (e.dividaEbitda < REGUA.divida.zeraEm) {
    alertas.push(`Dívida de ${vezes(e.dividaEbitda)} o EBITDA: acima de ${vezes(REGUA.divida.cheioAte)}.`);
  } else {
    alertas.push(`Dívida de ${vezes(e.dividaEbitda)} o EBITDA: alta, ${vezes(REGUA.divida.zeraEm)} ou mais.`);
  }

  // saúde: DY ou tendência
  if (e.objetivo === "dividendos") {
    if (e.dy === undefined) {
      foraDaNota.push("Dividend Yield ficou vazio: no foco em dividendos a parte dele na saúde financeira valeu 0.");
    } else if (e.dy >= REGUA.dy.cheioEm) {
      fortes.push(`Dividend Yield de ${pct(e.dy, 1)}: acima de ${REGUA.dy.cheioEm}%.`);
      if (e.dy > REGUA.dy.alertaAcima) {
        alertas.push(`DY acima de ${REGUA.dy.alertaAcima}% costuma vir de um dividendo extraordinário ou de um preço que caiu muito: confira se ele se repete.`);
      }
    } else if (e.dy === 0) {
      alertas.push("Sem dividendos no último ano.");
    } else if (e.dy < REGUA.dy.cheioEm / 2) {
      alertas.push(`Dividend Yield de ${pct(e.dy, 1)}: baixo pra quem busca dividendos.`);
    }
    if (e.valorizacao !== undefined) {
      foraDaNota.push("Valorização no período: só entra na nota no foco em valorização.");
    }
  } else {
    const escala = REGUA.tendencia[e.periodo];
    if (e.valorizacao === undefined) {
      foraDaNota.push("Valorização no período ficou vazia: no foco em valorização a parte da tendência valeu 0.");
    } else if (e.valorizacao >= escala / 2) {
      fortes.push(`Subiu ${pct(e.valorizacao, 1)} em ${periodo}: tendência de alta.`);
    } else if (e.valorizacao <= -escala / 2) {
      alertas.push(`Caiu ${pct(-e.valorizacao, 1)} em ${periodo}: tendência de queda.`);
    }
    if (e.dy !== undefined) {
      foraDaNota.push("Dividend Yield: no foco em valorização ele não entra na nota.");
    }
  }

  if (r.precoForaDaFaixa === "abaixo") {
    ajustes.push("O preço atual está abaixo da mínima informada: a conta usou a mínima.");
  } else if (r.precoForaDaFaixa === "acima") {
    ajustes.push("O preço atual está acima da máxima informada: a conta usou a máxima.");
  }
  if (r.faixaSemAmplitude) {
    ajustes.push("Mínima e máxima iguais: sem faixa pra comparar, o desconto contou o preço no meio dela.");
  }

  return { fortes, alertas, foraDaNota, ajustes };
}

/** 18,5 → "18,5"; 18 → "18" */
/* ---------- a busca pelo código ---------- */

/** de onde vêm os números da busca (a tela dá o crédito) */
export const FONTE_DA_COTACAO = { nome: "brapi.dev", url: "https://brapi.dev" };

export const TEXTO_DA_BUSCA = {
  titulo: "Buscar ação",
  rotulo: "Nome da empresa ou código da ação",
  placeholder: "Nome da empresa ou código",
  ajuda: "Ações da B3: digite o nome ou o código e escolha na lista. A busca preenche o preço e os fundamentos; você confere e ajusta. Ação dos EUA: preencha à mão.",
  vazio: "Digite o nome da empresa ou o código da ação.",
  invalido: "Não achamos ação da B3 com esse nome. Confira, ou digite o código (4 letras e 1 ou 2 números).",
  semSugestao: "Nenhuma ação da B3 com esse nome.",
  foraDoAr: "A busca está fora do ar agora. Dá pra preencher os campos à mão.",
  naoAchou: (codigo: string) => `Não achamos ${codigo} na B3. Confira o código; ação dos EUA, preencha à mão.`,
  confira: "Confira os números e ajuste o que quiser.",
  banco: "“É banco ou seguradora?” foi marcado pelo ramo da empresa.",
};

/** "Preço de hoje às 11:00, com até 30 minutos de atraso." — `precoEm` é o instante (ISO) que a fonte deu */
export function quandoFoiOPreco(precoEm: string | null, agora: Date): string {
  const instante = precoEm ? new Date(precoEm) : null;
  if (!instante || Number.isNaN(instante.getTime())) return "Último preço que a fonte tem.";
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO_BRASIL, hour: "2-digit", minute: "2-digit" }).format(
    instante,
  );
  if (dataNoFuso(instante) === dataNoFuso(agora)) return `Preço de hoje às ${hora}, com até 30 minutos de atraso.`;
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO_BRASIL, day: "2-digit", month: "2-digit" }).format(
    instante,
  );
  return `Último preço negociado, de ${dia} às ${hora}.`;
}

/** "A busca não trouxe o ROE e o Dividend Yield: preencha à mão, se tiver." */
export function textoDoQueABuscaNaoTrouxe(campos: CampoAnalise[]): string | null {
  if (campos.length === 0) return null;
  return `A busca não trouxe ${juntar(campos.map(comArtigo))}: preencha à mão, se tiver.`;
}

function comArtigo(c: CampoAnalise): string {
  const feminino: ReadonlySet<CampoAnalise> = new Set(["minima", "maxima", "valorizacao"]);
  return `${feminino.has(c) ? "a" : "o"} ${NOME_DO_CAMPO[c]}`;
}

function num(v: number, casas: number): string {
  return formatarDecimal(v, casas);
}

function pct(v: number, casas: number): string {
  return `${formatarDecimal(v, casas)}%`;
}

function vezes(v: number): string {
  return `${formatarDecimal(v, 1)}x`;
}

/** ["a", "b", "c"] → "a, b e c" */
function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens.join("");
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}
