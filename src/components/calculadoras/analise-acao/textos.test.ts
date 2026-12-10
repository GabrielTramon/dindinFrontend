import { describe, expect, it } from "vitest";
import { analisarAcao, type EntradaAnalise } from "./nota";
import { detalheDaSaude, resumoDaAnalise, resumoParaLeitor, textoDoQueFalta } from "./textos";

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

describe("resumoDaAnalise", () => {
  it("ABCD3: só pontos fortes, cada um com o número que o gerou", () => {
    const r = resumo(ABCD3);
    expect(r.fortes).toEqual([
      "Preço 27% abaixo da máxima de 1 ano, mais perto da mínima, com P/L e ROE sustentando.",
      "P/L de 8: na faixa de 5 a 15, um preço razoável pelo lucro.",
      "ROE de 18%: acima de 15%, a empresa gera bom lucro com o que tem.",
      "Dívida de 1,8x o EBITDA: abaixo de 2,5x.",
      "Dividend Yield de 7%: acima de 6%.",
    ]);
    expect(r.alertas).toEqual([]);
    expect(r.foraDaNota).toEqual([]);
    expect(r.ajustes).toEqual([]);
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
    expect(resumo({ ...ABCD3, bancoOuSeguradora: true }).foraDaNota).toEqual([
      "Dívida Líquida/EBITDA: em banco e seguradora a dívida é a matéria-prima do negócio, então não entra na nota.",
    ]);
    expect(resumo({ ...EFGH, dy: 4 }).foraDaNota).toEqual(["Dividend Yield: no foco em valorização ele não entra na nota."]);
    expect(resumo({ ...ABCD3, valorizacao: 5 }).foraDaNota).toEqual([
      "Valorização no período: só entra na nota no foco em valorização.",
    ]);
    expect(resumo({ ...ABCD3, dividaEbitda: undefined, dy: undefined }).foraDaNota).toEqual([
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
      "O preço atual está abaixo da mínima que você digitou: a conta usou a mínima.",
    ]);
    expect(resumo({ ...ABCD3, minima: 22, maxima: 22 }).ajustes).toEqual([
      "Mínima e máxima iguais: sem faixa pra comparar, o desconto contou o preço no meio dela.",
    ]);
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
