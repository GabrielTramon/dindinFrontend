import { describe, expect, it } from "vitest";
import {
  analisarAcao,
  conferirEntrada,
  fatorDosFundamentos,
  inteirosQueSomam,
  pontosDaDivida,
  pontosDaTendencia,
  pontosDoDesconto,
  pontosDoDY,
  pontosDoPL,
  pontosDoROE,
  posicaoNaFaixa,
  vereditoDaNota,
  type EntradaAnalise,
} from "./nota";

/** ABCD3 (de mentira), foco em dividendos: o primeiro exemplo do plano */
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

/** EFGH (de mentira), foco em valorização/EUA: empresa boa, mas cara e perto da máxima */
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

describe("P/L", () => {
  it.each([
    [-3, 0],
    [0, 0],
    [3, 20],
    [5, 25],
    [10, 25],
    [15, 25],
    [20, 20],
    [30, 10],
    [40, 0],
    [80, 0],
  ])("P/L %s vale %s", (pl, pontos) => {
    expect(pontosDoPL(pl)).toBeCloseTo(pontos, 9);
  });
});

describe("ROE", () => {
  it.each([
    [-5, 0],
    [0, 0],
    [9, 15],
    [15, 25],
    [50, 25],
  ])("ROE %s%% vale %s", (roe, pontos) => {
    expect(pontosDoROE(roe)).toBeCloseTo(pontos, 9);
  });
});

describe("desconto", () => {
  it("1 na mínima, 0 na máxima, 0,5 no meio", () => {
    expect(posicaoNaFaixa(20, 20, 30)).toBe(1);
    expect(posicaoNaFaixa(30, 20, 30)).toBe(0);
    expect(posicaoNaFaixa(25, 20, 30)).toBe(0.5);
  });

  it("fora da faixa fica no limite", () => {
    expect(posicaoNaFaixa(15, 20, 30)).toBe(1);
    expect(posicaoNaFaixa(40, 20, 30)).toBe(0);
  });

  it("mínima igual à máxima fica no meio", () => {
    expect(posicaoNaFaixa(20, 20, 20)).toBe(0.5);
  });

  it("vale inteiro só com P/L e ROE cheios; com os dois zerados, nada", () => {
    expect(pontosDoDesconto(1, fatorDosFundamentos(25, 25))).toBe(25);
    expect(pontosDoDesconto(1, fatorDosFundamentos(0, 25))).toBe(12.5);
    expect(pontosDoDesconto(1, fatorDosFundamentos(0, 0))).toBe(0);
  });
});

describe("saúde", () => {
  it.each([
    [-1, 12.5],
    [0, 12.5],
    [2.5, 12.5],
    [3.25, 6.25],
    [4, 0],
    [6, 0],
  ])("dívida %sx vale %s", (divida, pontos) => {
    expect(pontosDaDivida(divida)).toBeCloseTo(pontos, 9);
  });

  it.each([
    [0, 0],
    [3, 6.25],
    [6, 12.5],
    [15, 12.5],
  ])("DY %s%% vale %s", (dy, pontos) => {
    expect(pontosDoDY(dy)).toBeCloseTo(pontos, 9);
  });

  it("a régua da tendência acompanha o tamanho do período", () => {
    expect(pontosDaTendencia(0, "1a")).toBe(6.25);
    expect(pontosDaTendencia(20, "1a")).toBe(12.5);
    expect(pontosDaTendencia(-20, "1a")).toBe(0);
    expect(pontosDaTendencia(10, "1a")).toBeCloseTo(9.375, 9);
    // os mesmos 10% valem a metade cheia em 3 meses e em 30 dias
    expect(pontosDaTendencia(10, "3m")).toBe(12.5);
    expect(pontosDaTendencia(5, "30d")).toBe(12.5);
    expect(pontosDaTendencia(-5, "30d")).toBe(0);
  });
});

describe("veredito", () => {
  it.each([
    [0, "evitar"],
    [39, "evitar"],
    [40, "aguardar"],
    [64, "aguardar"],
    [65, "boa"],
    [100, "boa"],
  ] as const)("nota %s → %s", (nota, veredito) => {
    expect(vereditoDaNota(nota)).toBe(veredito);
  });
});

describe("analisarAcao", () => {
  it("ABCD3: 20 + 25 + 25 + 25 = 95, Boa oportunidade", () => {
    const r = analisarAcao(ABCD3);
    expect(r).not.toBeNull();
    expect(r!.pilares.map((p) => p.pontosNaTela)).toEqual([20, 25, 25, 25]);
    expect(r!.nota).toBe(95);
    expect(r!.veredito).toBe("boa");
    expect(r!.saude.map((p) => p.chave)).toEqual(["divida", "dy"]);
  });

  it("EFGH: 4 + 10 + 25 + 22,5 ≈ 62, Aguardar", () => {
    const r = analisarAcao(EFGH)!;
    expect(r.pilares[0].pontos).toBeCloseTo(4.375, 9);
    expect(r.pilares[1].pontos).toBeCloseTo(10, 9);
    expect(r.pilares[3].pontos).toBeCloseTo(22.5, 9);
    expect(r.nota).toBe(62);
    expect(r.veredito).toBe("aguardar");
    expect(r.saude.map((p) => p.chave)).toEqual(["divida", "tendencia"]);
  });

  it("empresa com prejuízo nunca chega a Boa oportunidade, com o resto todo perfeito", () => {
    for (const objetivo of ["dividendos", "valorizacao"] as const) {
      for (const banco of [false, true]) {
        for (const [pl, roe] of [
          [-5, 30],
          [0, 30],
          [8, -10],
          [8, 0],
          [-5, -10],
        ]) {
          const r = analisarAcao({
            objetivo,
            bancoOuSeguradora: banco,
            periodo: "1a",
            precoAtual: 10,
            minima: 10,
            maxima: 20,
            valorizacao: 50,
            pl,
            roe,
            dividaEbitda: -1,
            dy: 20,
          })!;
          expect(r.nota).toBeLessThanOrEqual(63);
          expect(r.veredito).not.toBe("boa");
        }
      }
    }
  });

  it("banco ou seguradora: a dívida sai e a outra parte vale o pilar inteiro", () => {
    const r = analisarAcao({ ...ABCD3, bancoOuSeguradora: true, dividaEbitda: 12, dy: 3 })!;
    expect(r.saude).toEqual([{ chave: "dy", pontos: 12.5, maximo: 25, vazia: false }]);
    expect(r.pilares[3].pontos).toBe(12.5);

    const v = analisarAcao({ ...EFGH, bancoOuSeguradora: true, valorizacao: 20 })!;
    expect(v.saude).toEqual([{ chave: "tendencia", pontos: 25, maximo: 25, vazia: false }]);
  });

  it("campo opcional vazio vale 0 e nunca sobe a nota", () => {
    const semDivida = analisarAcao({ ...ABCD3, dividaEbitda: undefined })!;
    expect(semDivida.saude[0]).toEqual({ chave: "divida", pontos: 0, maximo: 12.5, vazia: true });
    expect(semDivida.nota).toBe(83);

    const semDY = analisarAcao({ ...ABCD3, dy: undefined })!;
    expect(semDY.saude[1]).toMatchObject({ chave: "dy", pontos: 0, vazia: true });

    const semTendencia = analisarAcao({ ...EFGH, valorizacao: undefined })!;
    expect(semTendencia.saude[1]).toMatchObject({ chave: "tendencia", pontos: 0, vazia: true });
  });

  it("o foco decide se o DY ou a valorização contam", () => {
    const dividendos = analisarAcao({ ...ABCD3, valorizacao: -50 })!;
    expect(dividendos.nota).toBe(95);
    const valorizacao = analisarAcao({ ...EFGH, dy: 15 })!;
    expect(valorizacao.nota).toBe(62);
  });

  it("preço fora da faixa e faixa sem amplitude são avisados", () => {
    expect(analisarAcao({ ...ABCD3, precoAtual: 18 })!.precoForaDaFaixa).toBe("abaixo");
    expect(analisarAcao({ ...ABCD3, precoAtual: 35 })!.precoForaDaFaixa).toBe("acima");
    const plana = analisarAcao({ ...ABCD3, minima: 22, maxima: 22 })!;
    expect(plana.faixaSemAmplitude).toBe(true);
    expect(plana.posicao).toBe(0.5);
    expect(plana.precoForaDaFaixa).toBeNull();
  });

  it("os pilares na tela são inteiros e somam a nota, em qualquer combinação", () => {
    const valores = [-3, 0, 3, 7.3, 12.9, 17, 22.4, 33, 51];
    for (const pl of valores) {
      for (const roe of valores) {
        for (const atual of [20, 21.7, 24.4, 27.9, 30]) {
          for (const divida of [undefined, -1, 1.1, 2.9, 3.7, 5]) {
            for (const objetivo of ["dividendos", "valorizacao"] as const) {
              const r = analisarAcao({
                objetivo,
                bancoOuSeguradora: false,
                periodo: "3m",
                precoAtual: atual,
                minima: 20,
                maxima: 30,
                valorizacao: 3.3,
                pl,
                roe,
                dividaEbitda: divida,
                dy: 4.1,
              })!;
              const soma = r.pilares.reduce((s, p) => s + p.pontosNaTela, 0);
              expect(soma).toBe(r.nota);
              for (const p of r.pilares) {
                expect(Number.isInteger(p.pontosNaTela)).toBe(true);
                expect(p.pontosNaTela).toBeGreaterThanOrEqual(0);
                expect(p.pontosNaTela).toBeLessThanOrEqual(25);
                expect(Math.abs(p.pontosNaTela - p.pontos)).toBeLessThan(1);
              }
              expect(r.nota).toBeGreaterThanOrEqual(0);
              expect(r.nota).toBeLessThanOrEqual(100);
            }
          }
        }
      }
    }
  });

  it("sem os campos obrigatórios não há nota", () => {
    expect(analisarAcao({ ...ABCD3, pl: undefined })).toBeNull();
    expect(analisarAcao({ ...ABCD3, minima: 40 })).toBeNull();
  });
});

describe("conferirEntrada", () => {
  it("lista os obrigatórios que faltam, na ordem da tela", () => {
    const { faltam } = conferirEntrada({ objetivo: "dividendos", bancoOuSeguradora: false, periodo: "1a", pl: 8 });
    expect(faltam).toEqual(["precoAtual", "minima", "maxima", "roe"]);
  });

  it("preço zero ou negativo, e mínima acima da máxima, são erros", () => {
    expect(conferirEntrada({ ...ABCD3, precoAtual: 0 }).erros.precoAtual).toBeDefined();
    expect(conferirEntrada({ ...ABCD3, minima: 31 }).erros.maxima).toBe("A máxima precisa ser igual ou maior que a mínima.");
    expect(conferirEntrada(ABCD3).erros).toEqual({});
  });
});

describe("inteirosQueSomam", () => {
  it("o maior resto leva a unidade que falta", () => {
    expect(inteirosQueSomam([4.375, 10, 25, 22.5], 62)).toEqual([4, 10, 25, 23]);
    expect(inteirosQueSomam([0.5, 0.5, 0.5, 0.5], 2)).toEqual([1, 1, 0, 0]);
    expect(inteirosQueSomam([25, 25, 25, 25], 100)).toEqual([25, 25, 25, 25]);
  });
});
