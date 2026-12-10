import { describe, expect, it } from "vitest";
import { analisarAcao, type EntradaAnalise, type HistoricoDoLucro } from "./nota";
import {
  dataDoPonto,
  fraseDoPreco,
  precoEmReais,
  rotuloDoEixoDoPreco,
  TEXTO_DO_GRAFICO_DE_PRECO,
  ajudaDoCdi,
  ajudaDoIpca,
  detalheDaSaude,
  detalheDoPL,
  detalheDoROE,
  legendaDaMedia,
  linhaDoJuroReal,
  quandoFoiOPreco,
  resumoDaAnalise,
  resumoParaLeitor,
  textoDoQueABuscaNaoTrouxe,
  textoDoQueFalta,
  VEREDITOS,
} from "./textos";

const ABCD3: EntradaAnalise = {
  objetivo: "dividendos",
  bancoOuSeguradora: false,
  periodo: "1a",
  precoAtual: 22,
  minima: 20,
  maxima: 30,
  pl: 8,
  roe: 18,
  dividaEbitda: 1.8,
  dy: 7,
};

const EFGH: EntradaAnalise = {
  objetivo: "valorizacao",
  bancoOuSeguradora: false,
  periodo: "1a",
  precoAtual: 180,
  minima: 120,
  maxima: 200,
  valorizacao: 12,
  pl: 30,
  roe: 25,
  dividaEbitda: 0.5,
};

function resumo(e: EntradaAnalise) {
  return resumoDaAnalise(e, analisarAcao(e)!);
}

/** a renda fixa de 10/12/2026 (Banco Central): CDI 13,65% e IPCA de 12 meses 4,63% → juro real 8,62% */
const HOJE = { cdi: 13.65, ipca: 4.63 };

const AVISO_ROE_FIXO = "Sem o CDI, o ROE foi medido pela régua fixa: 15% leva a nota cheia.";
const AVISO_DY_FIXO = "Sem o CDI e a inflação: o Dividend Yield foi medido pela régua fixa, 6% leva a metade cheia.";
const AVISO_SEM_LUCRO =
  "Sem o lucro dos últimos anos (a busca de ações da B3 traz, quando a fonte tem): a nota não conferiu se o lucro está caindo, e o P/L valeu como está.";

/** lucros em bilhões, do ano `de` em diante, e os 12 meses até setembro de 2026 */
function historico(de: number, lucros: number[], doze: number): HistoricoDoLucro {
  return {
    anos: lucros.map((l, i) => ({ ano: de + i, lucro: l * 1e9 })),
    ultimos12Meses: { ate: "2026-09-30", lucro: doze * 1e9 },
  };
}
/** lucro estável: 10 bi por ano e 10 bi nos 12 meses */
const ESTAVEL = historico(2021, [10, 10, 10, 10, 10], 10);
/** a renda fixa de hoje e um histórico do lucro: nada fica de fora da nota por falta deles */
const TUDO = { ...HOJE, lucros: ESTAVEL };

describe("resumoDaAnalise", () => {
  it("ABCD3 sem a renda fixa: só pontos fortes, e o aviso de que a régua foi a fixa", () => {
    const r = resumo(ABCD3);
    expect(r.fortes).toEqual([
      "Preço 27% abaixo da máxima de 1 ano, mais perto da mínima, com P/L e ROE sustentando.",
      "P/L de 8: na faixa de 5 a 15, um preço razoável pelo lucro.",
      "ROE de 18%: acima de 15%, a empresa gera bom lucro com o que tem.",
      "Dívida de 1,8x o EBITDA: abaixo de 2,5x.",
      "Dividend Yield de 7%: acima de 6%.",
    ]);
    expect(r.alertas).toEqual([]);
    expect(r.foraDaNota).toEqual([AVISO_SEM_LUCRO, AVISO_ROE_FIXO, AVISO_DY_FIXO]);
    expect(r.ajustes).toEqual([]);
  });

  it("com o CDI: o ROE e o DY são comparados com a renda fixa, citando os números", () => {
    const forte = resumo({ ...ABCD3, ...TUDO, roe: 22, dy: 9 });
    expect(forte.fortes).toContain(
      "ROE de 22%: acima de 18,65% (o CDI mais 5 pontos), a empresa ganha sobre o patrimônio mais do que a renda fixa paga, com folga.",
    );
    expect(forte.fortes).toContain("Dividend Yield de 9%: acima do juro real (8,6%, o CDI descontada a inflação).");
    expect(forte.foraDaNota).toEqual([]);

    const fraca = resumo({ ...ABCD3, ...HOJE, roe: 6.8, dy: 3.7 });
    expect(fraca.alertas).toContain(
      "ROE de 6,8%: abaixo do CDI (13,65%). A empresa ganha sobre o patrimônio menos do que a renda fixa paga sem o risco da bolsa.",
    );
    expect(fraca.alertas).toContain("Dividend Yield de 3,7%: menos da metade do juro real (8,6%). Pra quem busca renda, é pouco.");

    // entre o CDI e o CDI + 5: nem forte nem alerta
    const meio = resumo({ ...ABCD3, ...HOJE, roe: 16 });
    expect([...meio.fortes, ...meio.alertas].some((t) => t.startsWith("ROE"))).toBe(false);
  });

  it("régua fixa avisada no bom saber: sem CDI, só sem a inflação, ou inflação acima do CDI", () => {
    expect(resumo({ ...ABCD3, cdi: 13.65, lucros: ESTAVEL }).foraDaNota).toEqual([AVISO_DY_FIXO]);
    expect(resumo({ ...ABCD3, cdi: 4, ipca: 5, lucros: ESTAVEL }).foraDaNota).toEqual([
      "Com a inflação igual ou acima do CDI, não há juro real pra comparar: o Dividend Yield foi medido pela régua fixa, 6% leva a metade cheia.",
    ]);
    // no foco em valorização o DY não conta: o aviso dele não aparece
    expect(resumo({ ...EFGH, cdi: 13.65, lucros: ESTAVEL }).foraDaNota).toEqual([]);
  });

  it("EFGH: preço perto da máxima e P/L alto viram alertas; a tendência de alta é ponto forte", () => {
    const r = resumo({ ...EFGH, precoAtual: 195 });
    expect(r.alertas).toEqual([
      "Preço perto da máxima de 1 ano: só 3% abaixo dela.",
      "P/L de 30: o preço equivale a 30 anos do lucro de hoje.",
    ]);
    expect(r.fortes).toContain("Subiu 12% em 1 ano: tendência de alta.");
  });

  it("ação barata com fundamentos fracos: o desconto não vale", () => {
    const r = resumo({ ...ABCD3, precoAtual: 20.5, pl: -4, roe: -2 });
    expect(r.alertas).toContain(
      "O preço está mais perto da mínima, mas P/L e ROE fracos tiram o valor do desconto: ação barata pode estar barata por um motivo.",
    );
    expect(r.alertas).toContain("P/L negativo (-4): a empresa teve prejuízo no último ano.");
    expect(r.alertas).toContain("ROE de -2%: a empresa perdeu dinheiro sobre o patrimônio.");
  });

  it("as armadilhas: P/L muito baixo, ROE e DY altos demais", () => {
    const r = resumo({ ...ABCD3, pl: 3, roe: 48, dy: 15 });
    expect(r.alertas.some((a) => a.startsWith("P/L de 3, abaixo de 5"))).toBe(true);
    expect(r.alertas.some((a) => a.startsWith("ROE acima de 40%"))).toBe(true);
    expect(r.alertas.some((a) => a.startsWith("DY acima de 12%"))).toBe(true);
  });

  it("o que não entrou na nota é dito, com o porquê", () => {
    expect(resumo({ ...ABCD3, ...TUDO, bancoOuSeguradora: true }).foraDaNota).toEqual([
      "Dívida Líquida/EBITDA: em banco e seguradora a dívida é a matéria-prima do negócio, então não entra na nota.",
    ]);
    expect(resumo({ ...EFGH, ...TUDO, dy: 4 }).foraDaNota).toEqual([
      "Dividend Yield: no foco em valorização ele não entra na nota.",
    ]);
    expect(resumo({ ...ABCD3, ...TUDO, valorizacao: 5 }).foraDaNota).toEqual([
      "Valorização no período: só entra na nota no foco em valorização.",
    ]);
    expect(resumo({ ...ABCD3, ...TUDO, dividaEbitda: undefined, dy: undefined }).foraDaNota).toEqual([
      "Dívida Líquida/EBITDA ficou vazia: a metade dela na saúde financeira valeu 0.",
      "Dividend Yield ficou vazio: no foco em dividendos a parte dele na saúde financeira valeu 0.",
    ]);
  });

  it("caixa líquido, dívida alta e queda no período", () => {
    expect(resumo({ ...ABCD3, dividaEbitda: -0.4 }).fortes).toContain("Mais caixa que dívida (dívida líquida negativa).");
    expect(resumo({ ...ABCD3, dividaEbitda: 3.1 }).alertas).toContain("Dívida de 3,1x o EBITDA: acima de 2,5x.");
    expect(resumo({ ...ABCD3, dividaEbitda: 5 }).alertas).toContain("Dívida de 5x o EBITDA: alta, 4x ou mais.");
    expect(resumo({ ...EFGH, periodo: "3m", valorizacao: -8 }).alertas).toContain("Caiu 8% em 3 meses: tendência de queda.");
  });

  it("os ajustes que a conta fez no que foi digitado", () => {
    expect(resumo({ ...ABCD3, precoAtual: 18 }).ajustes).toEqual([
      "O preço atual está abaixo da mínima informada: a conta usou a mínima.",
    ]);
    expect(resumo({ ...ABCD3, minima: 22, maxima: 22 }).ajustes).toEqual([
      "Mínima e máxima iguais: sem faixa pra comparar, o desconto contou o preço no meio dela.",
    ]);
  });
});

describe("o lucro ao longo dos anos", () => {
  it("lucro caindo é alerta, com os números e quanto o P/L valeu (o caso do BBAS3 em 10/12/2026)", () => {
    const e = { ...ABCD3, ...HOJE, lucros: historico(2021, [19.7, 29.8, 33.2, 29.2, 16.8], 14.1) };
    const r = analisarAcao(e)!;
    expect(resumoDaAnalise(e, r).alertas).toContain(
      "Lucro caindo: R$ 14 bi nos 12 meses até setembro de 2026, 45% abaixo da média de 2021 a 2025 (R$ 26 bi por ano). O P/L valeu 55% dos pontos: P/L baixo com lucro caindo pode estar barato por um motivo.",
    );
    expect(detalheDoPL(r)).toBe("Valeu 55%: lucro 45% abaixo da média de 2021 a 2025.");
    expect(legendaDaMedia(r.lucro!)).toBe("Média de 2021 a 2025: R$ 26 bi");
  });

  it("subindo e estável são pontos fortes; o P/L vale inteiro", () => {
    const e = { ...ABCD3, ...HOJE, lucros: historico(2021, [28.4, 30.7, 33.9, 42.1, 45.8], 48.6) };
    const r = analisarAcao(e)!;
    expect(resumoDaAnalise(e, r).fortes).toContain(
      "Lucro subindo: R$ 49 bi nos 12 meses até setembro de 2026, 34% acima da média de 2021 a 2025 (R$ 36 bi por ano).",
    );
    expect(detalheDoPL(r)).toBe("Lucro na média dos anos ou acima: o P/L valeu inteiro.");
    expect(resumo({ ...ABCD3, ...TUDO }).fortes).toContain(
      "Lucro estável: R$ 10 bi nos 12 meses até setembro de 2026, perto da média de 2021 a 2025 (R$ 10 bi por ano).",
    );
  });

  it("lucro que oscila e lucro fora da curva são alertas, mesmo subindo (o caso da PETR4)", () => {
    const petr = resumo({ ...ABCD3, ...HOJE, lucros: historico(2021, [107.3, 189, 125.2, 37, 110.6], 140.7) });
    expect(petr.alertas).toContain(
      "O lucro oscila: em 2024 foi R$ 37 bi, 33% da média de 2021 a 2025. Em empresa de ciclo (petróleo, minério, aço), P/L baixo costuma aparecer no auge do lucro.",
    );
    const pico = resumo({ ...ABCD3, ...HOJE, lucros: historico(2021, [10, 10, 10, 10, 10], 16) });
    expect(pico.alertas).toContain(
      "Lucro nos 12 meses até setembro de 2026 60% acima da média: se parte dele for pontual, o P/L de hoje parece mais barato do que é.",
    );
  });

  it("anos de prejuízo, prejuízo agora e soma negativa", () => {
    const umAno = analisarAcao({ ...ABCD3, ...HOJE, lucros: historico(2021, [10, -5, 10, 10, 10], 10) })!;
    expect(resumoDaAnalise({ ...ABCD3, ...HOJE }, umAno).alertas).toContain(
      "Prejuízo em 1 dos 5 anos de 2021 a 2025: o P/L valeu menos por isso.",
    );
    expect(detalheDoPL(umAno)).toBe("Valeu 80%: prejuízo em 1 dos 5 anos da média.");

    // com P/L positivo e prejuízo no balanço, o alerta do lucro aparece (com P/L negativo, o do P/L já diz)
    const prejuizo = { ...ABCD3, ...HOJE, lucros: historico(2021, [10, 10, 10, 10, 10], -2) };
    expect(resumo(prejuizo).alertas).toContain("Prejuízo nos 12 meses até setembro de 2026: −R$ 2 bi. O P/L não valeu.");
    expect(resumo({ ...prejuizo, pl: -5 }).alertas.some((a) => a.startsWith("Prejuízo nos 12 meses"))).toBe(false);

    const semMedia = resumo({ ...ABCD3, ...HOJE, lucros: historico(2021, [-10, -5, 1, 1, 1], 3) });
    expect(semMedia.alertas).toContain(
      "De 2021 a 2025, a soma deu prejuízo (−R$ 2,4 bi por ano): o lucro nos 12 meses até setembro de 2026 (R$ 3 bi) ainda não tem histórico que o sustente. O P/L não valeu.",
    );
  });

  it("histórico curto fica fora da nota, com o porquê", () => {
    const curto = { anos: [{ ano: 2024, lucro: 1e9 }, { ano: 2025, lucro: 1e9 }], ultimos12Meses: null };
    expect(resumo({ ...ABCD3, ...HOJE, lucros: curto }).foraDaNota).toEqual([
      "O lucro tem menos de 3 anos fechados pra comparar: curto demais pra dizer o rumo, o P/L valeu como está.",
    ]);
  });
});

describe("a renda fixa na tela", () => {
  it("a ajuda dos campos diz de onde e de quando vieram, até a pessoa mexer", () => {
    expect(ajudaDoCdi("2026-12-09", false)).toBe(
      "Banco Central, 09/12/2026. ROE igual a ele vale metade; com 5 pontos a mais, tudo.",
    );
    expect(ajudaDoCdi("2026-12-09", true)).toBe("ROE igual a ele vale metade; com 5 pontos a mais, tudo. Vazio, a régua fixa.");
    expect(ajudaDoCdi(null, false)).toBe("ROE igual a ele vale metade; com 5 pontos a mais, tudo. Vazio, a régua fixa.");
    expect(ajudaDoIpca("2026-10-01", false)).toBe("Banco Central, os 12 meses até outubro de 2026.");
    expect(ajudaDoIpca("2026-10-01", true)).toBe("Inflação dos últimos 12 meses. Com o CDI, dá o juro real.");
  });

  it("a linha do juro real e o detalhe do ROE seguem a régua da vez", () => {
    const hoje = analisarAcao({ ...ABCD3, ...HOJE })!.regua;
    expect(linhaDoJuroReal(hoje)).toBe(
      "Juro real: 8,6% ao ano (o CDI descontada a inflação). É com ele que o DY é comparado.",
    );
    expect(detalheDoROE(hoje)).toBe("Régua do CDI: 13,65% vale metade; 18,65%, tudo.");

    const fixa = analisarAcao(ABCD3)!.regua;
    expect(linhaDoJuroReal(fixa)).toBe("Sem o CDI, o ROE e o DY usam a régua fixa (15% e 6%).");
    expect(detalheDoROE(fixa)).toBe("Régua fixa: 15% vale tudo.");
    expect(linhaDoJuroReal(analisarAcao({ ...ABCD3, cdi: 4, ipca: 5 })!.regua)).toBe(
      "Sem juro real pra comparar: o DY usa a régua fixa de 6%.",
    );
  });
});

describe("frases da tela", () => {
  it("o que falta preencher, com artigo", () => {
    expect(textoDoQueFalta(["precoAtual", "minima", "pl"])).toBe(
      "Preencha o preço atual, a mínima e o P/L: a nota aparece aqui na hora.",
    );
    expect(textoDoQueFalta(["roe"])).toBe("Preencha o ROE: a nota aparece aqui na hora.");
  });

  it("o resumo do leitor de tela e o detalhe da saúde", () => {
    const r = analisarAcao(EFGH)!;
    expect(resumoParaLeitor(r)).toBe(
      "Nota 62 de 100: Aguardar. Desconto de preço 4 de 25, Preço justo (P/L) 10 de 25, Eficiência (ROE) 25 de 25, Saúde financeira 23 de 25.",
    );
    expect(detalheDaSaude(r)).toBe("Dívida 12,5 de 12,5 + Tendência 10 de 12,5");
  });
});

describe("a busca pelo código", () => {
  // 15h UTC = meio-dia em São Paulo
  const AGORA = new Date(Date.UTC(2026, 11, 10, 15, 0, 0));

  it("diz de quando é o preço, no horário de Brasília", () => {
    expect(quandoFoiOPreco("2026-12-10T14:00:30.000Z", AGORA)).toBe(
      "Preço de hoje às 11:00, com até 30 minutos de atraso.",
    );
    // 20h07 de 9/12 em São Paulo é 23h07 UTC
    expect(quandoFoiOPreco("2026-12-09T23:07:00.000Z", AGORA)).toBe("Último preço negociado, de 09/12 às 20:07.");
    expect(quandoFoiOPreco(null, AGORA)).toBe("Último preço que a fonte tem.");
    expect(quandoFoiOPreco("ontem", AGORA)).toBe("Último preço que a fonte tem.");
  });

  it("perto da meia-noite, o dia é o de São Paulo", () => {
    // 23h30 de 10/12 em São Paulo já é 11/12 em UTC
    const noite = new Date(Date.UTC(2026, 11, 11, 2, 30));
    expect(quandoFoiOPreco("2026-12-10T20:00:00.000Z", noite)).toBe(
      "Preço de hoje às 17:00, com até 30 minutos de atraso.",
    );
  });

  it("lista o que a busca não trouxe, com artigo", () => {
    expect(textoDoQueABuscaNaoTrouxe([])).toBeNull();
    expect(textoDoQueABuscaNaoTrouxe(["dy"])).toBe("A busca não trouxe o Dividend Yield: preencha à mão, se tiver.");
    expect(textoDoQueABuscaNaoTrouxe(["minima", "maxima", "roe"])).toBe(
      "A busca não trouxe a mínima, a máxima e o ROE: preencha à mão, se tiver.",
    );
  });

  it("o veredito fala dos números informados, digitados ou buscados", () => {
    for (const v of Object.values(VEREDITOS)) expect(v.frase.startsWith("Pelos números informados, ")).toBe(true);
  });
});

describe("o gráfico do preço", () => {
  it("preço com centavos e a variação do período, com o 'desde' no tudo", () => {
    expect(precoEmReais(41.6)).toBe("R$ 41,60");
    expect(fraseDoPreco(10.85, 41.63, "10a", null)).toBe("De R$ 10,85 a R$ 41,63 em 10 anos: +283,7% no preço.");
    expect(fraseDoPreco(40, 30, "tudo", "2000-01-03")).toBe("De R$ 40,00 a R$ 30,00 desde 2000: −25% no preço.");
    expect(TEXTO_DO_GRAFICO_DE_PRECO.titulo("tudo", null)).toBe("Preço em toda a história");
    expect(TEXTO_DO_GRAFICO_DE_PRECO.titulo("30d", null)).toBe("Preço em 30 dias");
  });

  it("o eixo e a dica falam a língua do período", () => {
    expect(rotuloDoEixoDoPreco("2026-11-10", "30d")).toBe("10/nov");
    expect(rotuloDoEixoDoPreco("2025-12-08", "1a")).toBe("dez/25");
    expect(rotuloDoEixoDoPreco("2021-03-01", "5a")).toBe("2021");
    expect(dataDoPonto("2026-12-07", "10a", false)).toBe("semana de 07/12/2026");
    expect(dataDoPonto("2026-12-10", "10a", true)).toBe("10/12/2026");
    expect(dataDoPonto("2026-12-09", "3m", false)).toBe("09/12/2026");
  });

  it("sem gráfico: diz por quê", () => {
    expect(TEXTO_DO_GRAFICO_DE_PRECO.semGrafico("10a", null)).toBe("A fonte não trouxe o histórico de 10 anos desta ação.");
    expect(TEXTO_DO_GRAFICO_DE_PRECO.semGrafico("10a", "2021-07-05")).toBe(
      "A fonte tem o preço desta ação desde 05/07/2021: não dá 10 anos. Escolha um período menor ou Tudo.",
    );
  });

  it("valorização ao ano nos períodos de anos", () => {
    const e: EntradaAnalise = {
      objetivo: "valorizacao",
      bancoOuSeguradora: false,
      periodo: "10a",
      precoAtual: 22,
      minima: 20,
      maxima: 30,
      valorizacao: 12,
      pl: 10,
      roe: 20,
    };
    const r = analisarAcao(e)!;
    expect(resumoDaAnalise(e, r).fortes).toContain("Subiu 12% ao ano em 10 anos: tendência de alta.");
    const caiu = { ...e, periodo: "tudo" as const, valorizacao: -9 };
    expect(resumoDaAnalise(caiu, analisarAcao(caiu)!).alertas).toContain("Caiu 9% ao ano em toda a história: tendência de queda.");
  });
});
