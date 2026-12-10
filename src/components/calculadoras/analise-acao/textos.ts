import { dataNoFuso, FUSO_BRASIL } from "@/domain";
import { formatarDecimal } from "@/lib/decimal";
import { formatBRLCurto } from "@/lib/format";
import {
  PERIODOS_DE_ANOS,
  REGUA,
  type CampoAnalise,
  type ChavePilar,
  type EntradaAnalise,
  type LucroNaNota,
  type PeriodoDoPreco,
  type ReguaDaVez,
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

/** "30 dias", "3 meses", "1 ano"…: o período dentro da frase ("Mínima em 10 anos", "a máxima de toda a história") */
export const NOME_DO_PERIODO: Record<PeriodoDoPreco, string> = {
  "30d": "30 dias",
  "3m": "3 meses",
  "1a": "1 ano",
  "5a": "5 anos",
  "10a": "10 anos",
  tudo: "toda a história",
};

/** o período no botão da escolha: curto ("Tudo") */
export const ROTULO_DO_PERIODO: Record<PeriodoDoPreco, string> = { ...NOME_DO_PERIODO, tudo: "Tudo" };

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

  // o lucro ao longo dos anos (o freio do P/L)
  const l = r.lucro;
  if (l) {
    const periodoDaMedia = periodoDaBase(l);
    if (l.rumo === "subindo" || l.rumo === "estavel") {
      fortes.push(fraseDoLucro(l));
    } else if (l.rumo === "caindo") {
      alertas.push(`${fraseDoLucro(l)} O P/L valeu ${pct(l.fator * 100, 0)} dos pontos: P/L baixo com lucro caindo pode estar barato por um motivo.`);
    } else if (l.rumo === "sem-media") {
      alertas.push(`${fraseDoLucro(l)} O P/L não valeu.`);
    } else if (pl > 0) {
      // P/L positivo com prejuízo no balanço: os dois números não conversam (com P/L negativo, o alerta dele já diz)
      alertas.push(`${fraseDoLucro(l)} O P/L não valeu.`);
    }
    if (l.anosComPrejuizo > 0 && (l.rumo === "subindo" || l.rumo === "estavel" || l.rumo === "caindo")) {
      alertas.push(`Prejuízo em ${l.anosComPrejuizo} dos ${l.base.length} anos de ${periodoDaMedia}: o P/L valeu menos por isso.`);
    }
    if (l.piorAno) {
      alertas.push(
        `O lucro oscila: em ${l.piorAno.ano} foi ${reais(l.piorAno.lucro)}, ${pct((l.piorAno.lucro / l.media) * 100, 0)} da média de ${periodoDaMedia}. Em empresa de ciclo (petróleo, minério, aço), P/L baixo costuma aparecer no auge do lucro.`,
      );
    }
    if (l.razao !== null && l.razao >= REGUA.lucro.foraDaCurva) {
      alertas.push(
        `Lucro ${quandoFoiOAgora(l)} ${pct((l.razao - 1) * 100, 0)} acima da média: se parte dele for pontual, o P/L de hoje parece mais barato do que é.`,
      );
    }
  } else if (r.lucroFora === "curto") {
    foraDaNota.push(
      `O lucro tem menos de ${REGUA.lucro.anosMinimos} anos fechados pra comparar: curto demais pra dizer o rumo, o P/L valeu como está.`,
    );
  } else {
    foraDaNota.push(
      "Sem o lucro dos últimos anos (a busca de ações da B3 traz, quando a fonte tem): a nota não conferiu se o lucro está caindo, e o P/L valeu como está.",
    );
  }

  // ROE: com o CDI, comparado com a renda fixa; sem ele, a régua fixa
  const roe = e.roe as number;
  const { cdi, roeCheioEm, juroReal, dyCheioEm } = r.regua;
  if (roe <= 0) {
    alertas.push(`ROE de ${pct(roe, 1)}: a empresa perdeu dinheiro sobre o patrimônio.`);
  } else if (roe >= roeCheioEm) {
    fortes.push(
      cdi === null
        ? `ROE de ${pct(roe, 1)}: acima de ${REGUA.roe.cheioEm}%, a empresa gera bom lucro com o que tem.`
        : `ROE de ${pct(roe, 1)}: acima de ${pct(roeCheioEm, 2)} (o CDI mais ${REGUA.roe.premioSobreOCdi} pontos), a empresa ganha sobre o patrimônio mais do que a renda fixa paga, com folga.`,
    );
    if (roe > REGUA.roe.alertaAcima) {
      alertas.push(`ROE acima de ${REGUA.roe.alertaAcima}% costuma vir de patrimônio pequeno ou de um lucro pontual: confira se ele se repete.`);
    }
  } else if (cdi !== null && roe < cdi) {
    alertas.push(
      `ROE de ${pct(roe, 1)}: abaixo do CDI (${pct(cdi, 2)}). A empresa ganha sobre o patrimônio menos do que a renda fixa paga sem o risco da bolsa.`,
    );
  } else if (cdi === null && roe < 6) {
    alertas.push(`ROE de ${pct(roe, 1)}: baixo, a empresa rende pouco sobre o patrimônio.`);
  }
  if (cdi === null) {
    foraDaNota.push(`Sem o CDI, o ROE foi medido pela régua fixa: ${REGUA.roe.cheioEm}% leva a nota cheia.`);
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
    } else if (e.dy >= dyCheioEm) {
      fortes.push(
        juroReal === null
          ? `Dividend Yield de ${pct(e.dy, 1)}: acima de ${REGUA.dy.cheioEm}%.`
          : `Dividend Yield de ${pct(e.dy, 1)}: acima do juro real (${pct(juroReal, 1)}, o CDI descontada a inflação).`,
      );
      if (e.dy > REGUA.dy.alertaAcima) {
        alertas.push(`DY acima de ${REGUA.dy.alertaAcima}% costuma vir de um dividendo extraordinário ou de um preço que caiu muito: confira se ele se repete.`);
      }
    } else if (e.dy === 0) {
      alertas.push("Sem dividendos no último ano.");
    } else if (e.dy < dyCheioEm / 2) {
      alertas.push(
        juroReal === null
          ? `Dividend Yield de ${pct(e.dy, 1)}: baixo pra quem busca dividendos.`
          : `Dividend Yield de ${pct(e.dy, 1)}: menos da metade do juro real (${pct(juroReal, 1)}). Pra quem busca renda, é pouco.`,
      );
    }
    if (juroReal === null) {
      const motivo =
        cdi !== null && e.ipca !== undefined
          ? "Com a inflação igual ou acima do CDI, não há juro real pra comparar"
          : "Sem o CDI e a inflação";
      foraDaNota.push(`${motivo}: o Dividend Yield foi medido pela régua fixa, ${REGUA.dy.cheioEm}% leva a metade cheia.`);
    }
    if (e.valorizacao !== undefined) {
      foraDaNota.push("Valorização no período: só entra na nota no foco em valorização.");
    }
  } else {
    const escala = REGUA.tendencia[e.periodo];
    if (e.valorizacao === undefined) {
      foraDaNota.push("Valorização no período ficou vazia: no foco em valorização a parte da tendência valeu 0.");
    } else {
      // nos períodos de anos a valorização é a média ao ano
      const aoAno = PERIODOS_DE_ANOS.has(e.periodo) ? " ao ano" : "";
      if (e.valorizacao >= escala / 2) {
        fortes.push(`Subiu ${pct(e.valorizacao, 1)}${aoAno} em ${periodo}: tendência de alta.`);
      } else if (e.valorizacao <= -escala / 2) {
        alertas.push(`Caiu ${pct(-e.valorizacao, 1)}${aoAno} em ${periodo}: tendência de queda.`);
      }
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

/* ---------- o lucro ao longo dos anos ---------- */

export const TEXTO_DO_LUCRO = {
  titulo: "Lucro nos últimos anos",
  /** o aviso embaixo da busca, quando ela achou a ação mas não o histórico */
  naoVeioNaBusca: "A fonte não trouxe o lucro dos últimos anos: o P/L vale como está.",
  agoraCurto: "12 meses",
};

/** "nos 12 meses até setembro de 2026" ou "em 2025" */
export function quandoFoiOAgora(l: LucroNaNota): string {
  return l.agora.ate ? `nos 12 meses até ${mesPorExtenso(l.agora.ate)}` : `em ${l.agora.ano}`;
}

/** o rótulo da coluna de agora no gráfico: "12 meses" ou o ano */
export function rotuloDoAgora(l: LucroNaNota): string {
  return l.agora.ate ? TEXTO_DO_LUCRO.agoraCurto : String(l.agora.ano);
}

/** "2021 a 2025" (os anos da média) */
export function periodoDaBase(l: LucroNaNota): string {
  const primeiro = l.base[0]!.ano;
  const ultimo = l.base[l.base.length - 1]!.ano;
  return primeiro === ultimo ? String(primeiro) : `${primeiro} a ${ultimo}`;
}

/** a legenda da linha da média, em cima do gráfico: "Média de 2021 a 2025: R$ 114 bi" */
export function legendaDaMedia(l: LucroNaNota): string {
  return `Média de ${periodoDaBase(l)}: ${reais(l.media)}`;
}

/** a frase do rumo do lucro, com os números que a geraram (embaixo do gráfico e no resumo) */
export function fraseDoLucro(l: LucroNaNota): string {
  const quando = quandoFoiOAgora(l);
  const periodo = periodoDaBase(l);
  const media = `a média de ${periodo} (${reais(l.media)} por ano)`;
  switch (l.rumo) {
    case "subindo":
      return `Lucro subindo: ${reais(l.agora.lucro)} ${quando}, ${pct((l.razao! - 1) * 100, 0)} acima d${media}.`;
    case "estavel":
      return `Lucro estável: ${reais(l.agora.lucro)} ${quando}, perto d${media}.`;
    case "caindo":
      return `Lucro caindo: ${reais(l.agora.lucro)} ${quando}, ${pct((1 - l.razao!) * 100, 0)} abaixo d${media}.`;
    case "prejuizo":
      return `Prejuízo ${quando}: ${reais(l.agora.lucro)}.`;
    case "sem-media":
      return `De ${periodo}, a soma deu prejuízo (${reais(l.media)} por ano): o lucro ${quando} (${reais(l.agora.lucro)}) ainda não tem histórico que o sustente.`;
  }
}

/** a linha embaixo da barra do P/L: quanto ele valeu pelo lucro; null sem histórico */
export function detalheDoPL(r: ResultadoAnalise): string | null {
  const l = r.lucro;
  if (!l) return null;
  if (l.fator >= 1) return "Lucro na média dos anos ou acima: o P/L valeu inteiro.";
  const valeu = `Valeu ${pct(l.fator * 100, 0)}`;
  switch (l.rumo) {
    case "prejuizo":
      return `${valeu}: prejuízo ${quandoFoiOAgora(l)}.`;
    case "sem-media":
      return `${valeu}: prejuízo na soma de ${periodoDaBase(l)}.`;
    case "caindo":
      return `${valeu}: lucro ${pct((1 - l.razao!) * 100, 0)} abaixo da média de ${periodoDaBase(l)}${l.anosComPrejuizo > 0 ? ", com ano de prejuízo" : ""}.`;
    default:
      return `${valeu}: prejuízo em ${l.anosComPrejuizo} dos ${l.base.length} anos da média.`;
  }
}

/** a dica e a tabela do gráfico: "R$ 14,1 bi" de lucro ou "Prejuízo de R$ 40 mi" */
export function lucroDoPeriodo(lucro: number): string {
  return lucro < 0 ? `Prejuízo de ${formatBRLCurto(-lucro)}` : `Lucro de ${formatBRLCurto(lucro)}`;
}

/** o que o leitor de tela ouve do gráfico do lucro */
export function resumoDoGraficoDoLucro(l: LucroNaNota): string {
  const anos = l.base.map((a) => `${a.ano}: ${reais(a.lucro)}`).join("; ");
  return `Lucro de cada ano, ${anos}; ${rotuloDoAgora(l)}: ${reais(l.agora.lucro)}. ${fraseDoLucro(l)}`;
}

/** R$ curto, com o sinal de menos tipográfico: "R$ 14,1 bi", "−R$ 40 mi" */
export function reais(v: number): string {
  return v < 0 ? `−${formatBRLCurto(-v)}` : formatBRLCurto(v);
}

/* ---------- a renda fixa na régua (CDI e inflação) ---------- */

export const TEXTO_DA_REGUA = {
  legenda: "Renda fixa de hoje",
  intro:
    "A régua do ROE e do Dividend Yield: a ação é comparada com o que a renda fixa paga. Os números vêm do Banco Central; troque se quiser comparar com outra taxa (ação dos EUA: os juros de lá).",
  cdi: "CDI (ao ano)",
  ipca: "Inflação em 12 meses (IPCA)",
  voltar: "Usar os números de hoje",
  semCdi: "Sem o CDI, o ROE e o DY usam a régua fixa (15% e 6%).",
};

/** a ajuda embaixo do campo do CDI: de onde e de quando ele veio, se veio do Banco Central */
export function ajudaDoCdi(em: string | null, mexeu: boolean): string {
  if (em && !mexeu) return `Banco Central, ${dataCurta(em)}. ROE igual a ele vale metade; com 5 pontos a mais, tudo.`;
  return "ROE igual a ele vale metade; com 5 pontos a mais, tudo. Vazio, a régua fixa.";
}

/** a ajuda embaixo do campo da inflação */
export function ajudaDoIpca(em: string | null, mexeu: boolean): string {
  if (em && !mexeu) return `Banco Central, os 12 meses até ${mesPorExtenso(em)}.`;
  return "Inflação dos últimos 12 meses. Com o CDI, dá o juro real.";
}

/** "Juro real: 8,6% ao ano (o CDI descontada a inflação). É com ele que o DY é comparado." */
export function linhaDoJuroReal(regua: ReguaDaVez): string {
  if (regua.cdi === null) return TEXTO_DA_REGUA.semCdi;
  if (regua.juroReal === null) return "Sem juro real pra comparar: o DY usa a régua fixa de 6%.";
  return `Juro real: ${pct(regua.juroReal, 1)} ao ano (o CDI descontada a inflação). É com ele que o DY é comparado.`;
}

/** a linha embaixo da barra do ROE: a régua que a conta usou */
export function detalheDoROE(regua: ReguaDaVez): string {
  if (regua.cdi === null) return `Régua fixa: ${pct(REGUA.roe.cheioEm, 0)} vale tudo.`;
  return `Régua do CDI: ${pct(regua.cdi, 2)} vale metade; ${pct(regua.roeCheioEm, 2)}, tudo.`;
}

/** "2026-12-09" → "09/12/2026" */
function dataCurta(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/** "2026-10-01" → "outubro de 2026" */
function mesPorExtenso(iso: string): string {
  return `${MESES[Number(iso.slice(5, 7)) - 1] ?? iso.slice(5, 7)} de ${iso.slice(0, 4)}`;
}

/* ---------- o gráfico do preço ---------- */

/** "R$ 41,63": preço de ação tem centavos (fora da regra do site, que mostra dinheiro sem eles) */
export function precoEmReais(v: number): string {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** o período no título e nas frases do gráfico: "10 anos"; o "tudo" com o ano em que a série começa */
export function nomeDoPeriodoNoGrafico(periodo: PeriodoDoPreco, desde: string | null): string {
  return periodo === "tudo" && desde ? `desde ${desde.slice(0, 4)}` : `em ${NOME_DO_PERIODO[periodo]}`;
}

const PERIODOS_DIARIOS: ReadonlySet<PeriodoDoPreco> = new Set(["30d", "3m"]);

export const TEXTO_DO_GRAFICO_DE_PRECO = {
  titulo: (periodo: PeriodoDoPreco, desde: string | null) => `Preço ${nomeDoPeriodoNoGrafico(periodo, desde)}`,
  /** a ressalva, no próprio gráfico */
  nota: (periodo: PeriodoDoPreco) =>
    `${PERIODOS_DIARIOS.has(periodo) ? "Fechamento de cada dia" : "Fechamento de cada semana"}, corrigido pelos desdobramentos. A valorização da nota conta também os proventos pagos.`,
  faixa: "As linhas tracejadas são a mínima e a máxima que a nota usa.",
  /** a busca trouxe a ação, mas não o histórico desse período */
  semGrafico: (periodo: PeriodoDoPreco, desdeDaSerie: string | null) =>
    PERIODOS_DIARIOS.has(periodo) || desdeDaSerie === null
      ? `A fonte não trouxe o histórico de ${NOME_DO_PERIODO[periodo]} desta ação.`
      : `A fonte tem o preço desta ação desde ${dataCurta(desdeDaSerie)}: não dá ${NOME_DO_PERIODO[periodo]}. Escolha um período menor ou Tudo.`,
};

/** "De R$ 10,85 a R$ 41,63 em 10 anos: +283,7% no preço." */
export function fraseDoPreco(primeiro: number, ultimo: number, periodo: PeriodoDoPreco, desde: string | null): string {
  const variacao = (ultimo / primeiro - 1) * 100;
  const sinal = variacao > 0 ? "+" : variacao < 0 ? "−" : "";
  return `De ${precoEmReais(primeiro)} a ${precoEmReais(ultimo)} ${nomeDoPeriodoNoGrafico(periodo, desde)}: ${sinal}${pct(Math.abs(variacao), 1)} no preço.`;
}

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** o rótulo do eixo de baixo: "10/nov" (dias), "nov/25" (1 ano), "2021" (anos) */
export function rotuloDoEixoDoPreco(dia: string, periodo: PeriodoDoPreco): string {
  const mes = MESES_CURTOS[Number(dia.slice(5, 7)) - 1] ?? dia.slice(5, 7);
  if (PERIODOS_DIARIOS.has(periodo)) return `${dia.slice(8, 10)}/${mes}`;
  if (periodo === "1a") return `${mes}/${dia.slice(2, 4)}`;
  return dia.slice(0, 4);
}

/** a data de um ponto, na dica e na tabela: "09/12/2026" ou "semana de 07/12/2026" */
export function dataDoPonto(dia: string, periodo: PeriodoDoPreco, ultimo: boolean): string {
  if (ultimo || PERIODOS_DIARIOS.has(periodo)) return dataCurta(dia);
  return `semana de ${dataCurta(dia)}`;
}

/* ---------- o filtro por nota e DY ---------- */

const FOCO_NO_FILTRO: Record<"dividendos" | "valorizacao", string> = {
  dividendos: "foco em dividendos",
  valorizacao: "foco em valorização",
};

export const TEXTO_DO_FILTRO = {
  botao: "Filtrar por nota e DY",
  nota: "Nota a partir de",
  ajudaDaNota: "De 0 a 100. Vazio, qualquer nota.",
  dy: "DY a partir de",
  ajudaDoDy: "Vazio, qualquer DY.",
  ordem: "Ordem da lista",
  carregando: "Carregando as notas…",
  foraDoAr: "Não deu pra carregar a lista agora. Busque a ação pelo nome.",
  tentarDeNovo: "Tentar de novo",
  semVarredura:
    "A lista das notas sai depois do fechamento da bolsa, num dia útil. Volte mais tarde ou busque a ação pelo nome.",
  nenhuma: "Nenhuma ação com esses números. Baixe a nota ou o DY.",
  /** a ressalva, embaixo da lista */
  rodape:
    "Só ações com mais de R$ 1 milhão negociados por dia, com os números da última varredura (os fundamentos podem ter até um mês). A nota da lista usa o CDI e a inflação daquele dia. A ordem é a da conta, não recomendação de compra.",
  colunas: { acao: "Ação", dy: "DY", nota: "Nota" },
};

/** "Notas com foco em dividendos e o preço de 1 ano." — e, nos períodos de anos, que a lista fica em 1 ano */
export function comoOFiltroCalcula(
  objetivo: "dividendos" | "valorizacao",
  periodoDaTela: PeriodoDoPreco,
  periodoDaLista: PeriodoDoPreco,
): string {
  const base = `Notas com ${FOCO_NO_FILTRO[objetivo]} e o preço de ${NOME_DO_PERIODO[periodoDaLista]}`;
  return periodoDaTela === periodoDaLista
    ? `${base}, como no formulário.`
    : `${base}: a lista não tem ${NOME_DO_PERIODO[periodoDaTela]} (só a ação escolhida tem).`;
}

/** "12 de 158 ações · notas de 10/12/2026" */
export function contagemDoFiltro(passam: number, total: number, data: string): string {
  return `${passam} de ${total} ${total === 1 ? "ação" : "ações"} · notas de ${dataCurta(data)}`;
}

/** "Mostrar mais 20" */
export function mostrarMais(quantas: number): string {
  return `Mostrar mais ${quantas}`;
}

/** o nome da linha pro leitor de tela: "ABCD3, Abcd: nota 82, DY 4%. Analisar" */
export function linhaDoFiltroParaLeitor(a: { codigo: string; nome: string | null; nota: number; dy: number | null }): string {
  return `${a.codigo}${a.nome ? `, ${a.nome}` : ""}: nota ${a.nota}, ${a.dy === null ? "DY não informado" : `DY ${pct(a.dy, 1)}`}. Analisar`;
}

/** o DY na linha: "7,1%" ou "—" */
export function dyNaLinha(dy: number | null): string {
  return dy === null ? "—" : pct(dy, 1);
}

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
