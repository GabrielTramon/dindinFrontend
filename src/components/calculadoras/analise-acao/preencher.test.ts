import { describe, expect, it } from "vitest";
import type { DadosDaAcao } from "@/lib/cotacao-b3";
import { lerDecimal } from "@/lib/decimal";
import { analisarAcao } from "./nota";
import { camposSemDado, textosDaCotacao, textosDaFaixa } from "./preencher";

// código de mentira, como em todo exemplo do site
const DADOS: DadosDaAcao = {
  codigo: "ABCD3",
  nome: "Empresa Abcd SA",
  preco: 1234.5,
  precoEm: "2026-12-10T14:00:30.000Z",
  periodos: {
    "30d": { minima: 1100, maxima: 1300.25, valorizacao: 4.2 },
    "1a": { minima: 900, maxima: 1500, valorizacao: null },
  },
  pl: -80,
  roe: 27.8,
  dividaEbitda: -0.35,
  dy: null,
  bancoOuSeguradora: false,
  lucros: null,
};

describe("textosDaCotacao", () => {
  it("vira o texto que a pessoa digitaria, e a calculadora lê de volta o mesmo número", () => {
    const textos = textosDaCotacao(DADOS, "30d");
    expect(textos).toEqual({
      precoAtual: "1.234,5",
      minima: "1.100",
      maxima: "1.300,25",
      valorizacao: "4,2",
      pl: "-80",
      roe: "27,8",
      dividaEbitda: "-0,35",
      dy: "",
    });
    // ida e volta: o que vai pro campo é o número que veio
    expect(lerDecimal(textos.precoAtual)).toBe(1234.5);
    expect(lerDecimal(textos.maxima)).toBe(1300.25);
    expect(lerDecimal(textos.pl, { negativo: true })).toBe(-80);
    expect(lerDecimal(textos.dividaEbitda, { negativo: true })).toBe(-0.35);
  });

  it("período sem dado deixa a faixa vazia (nunca a de outro período)", () => {
    expect(textosDaFaixa(DADOS, "3m")).toEqual({ minima: "", maxima: "", valorizacao: "" });
    expect(textosDaFaixa(DADOS, "1a")).toEqual({ minima: "900", maxima: "1.500", valorizacao: "" });
  });

  it("com tudo o que a busca traz, a nota sai", () => {
    const t = textosDaCotacao({ ...DADOS, pl: 8, dy: 7 }, "30d");
    const ler = (c: keyof typeof t) => lerDecimal(t[c], { negativo: true });
    const resultado = analisarAcao({
      objetivo: "dividendos",
      bancoOuSeguradora: false,
      periodo: "30d",
      precoAtual: ler("precoAtual"),
      minima: ler("minima"),
      maxima: ler("maxima"),
      valorizacao: ler("valorizacao"),
      pl: ler("pl"),
      roe: ler("roe"),
      dividaEbitda: ler("dividaEbitda"),
      dy: ler("dy"),
    });
    expect(resultado?.nota).toBeGreaterThan(0);
  });
});

describe("camposSemDado", () => {
  it("só lista o que conta na nota do foco escolhido", () => {
    // dividendos: o DY conta, a valorização não
    expect(camposSemDado(DADOS, { periodo: "30d", objetivo: "dividendos", banco: false })).toEqual(["dy"]);
    // valorização: o contrário
    expect(camposSemDado(DADOS, { periodo: "1a", objetivo: "valorizacao", banco: false })).toEqual(["valorizacao"]);
  });

  it("período sem faixa pede a mínima e a máxima", () => {
    expect(camposSemDado(DADOS, { periodo: "3m", objetivo: "valorizacao", banco: false })).toEqual([
      "minima",
      "maxima",
      "valorizacao",
    ]);
  });

  it("banco não sente falta da dívida", () => {
    const semDivida = { ...DADOS, dividaEbitda: null, dy: 6 };
    expect(camposSemDado(semDivida, { periodo: "30d", objetivo: "dividendos", banco: false })).toEqual(["dividaEbitda"]);
    expect(camposSemDado(semDivida, { periodo: "30d", objetivo: "dividendos", banco: true })).toEqual([]);
  });
});
