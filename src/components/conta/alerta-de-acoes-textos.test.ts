import { describe, expect, it } from "vitest";
import {
  AJUDA_DA_FAIXA,
  ERRO_FAIXA,
  ERRO_NOTA,
  dataCurta,
  errosDaFaixa,
  fraseDaRegua,
  fraseDaVarredura,
  lerNota,
  resumoDaFaixa,
} from "./alerta-de-acoes-textos";

const acao = (codigo: string) => ({ codigo, nome: null, nota: 70, veredito: "boa" as const, preco: 10 });

describe("lerNota", () => {
  it.each([
    ["0", 0],
    ["65", 65],
    [" 100 ", 100],
  ])('"%s" → %d', (texto, nota) => {
    expect(lerNota(texto)).toBe(nota);
  });

  it.each(["", "101", "-1", "7,5", "7.5", "abc", "1000"])('"%s" não é nota', (texto) => {
    expect(lerNota(texto)).toBeNull();
  });
});

describe("errosDaFaixa", () => {
  it("faixa certa (inclusive mínima = máxima): sem erro", () => {
    expect(errosDaFaixa({ notaMinima: "65", notaMaxima: "100" })).toEqual({});
    expect(errosDaFaixa({ notaMinima: "70", notaMaxima: "70" })).toEqual({});
  });

  it("as mesmas mensagens da API: fora de 0–100 em cada campo, e a máxima menor que a mínima", () => {
    expect(errosDaFaixa({ notaMinima: "", notaMaxima: "120" })).toEqual({ notaMinima: ERRO_NOTA, notaMaxima: ERRO_NOTA });
    expect(errosDaFaixa({ notaMinima: "80", notaMaxima: "70" })).toEqual({ notaMaxima: ERRO_FAIXA });
    // com a mínima inválida, a máxima não é comparada com nada
    expect(errosDaFaixa({ notaMinima: "x", notaMaxima: "10" })).toEqual({ notaMinima: ERRO_NOTA });
  });
});

describe("frases", () => {
  it("dataCurta", () => {
    expect(dataCurta("2026-12-10")).toBe("10/12/2026");
  });

  it("fraseDaVarredura: nenhuma, uma e várias", () => {
    expect(fraseDaVarredura({ data: "2026-12-10", comNota: 161, naFaixa: [] })).toBe(
      "Pelo fechamento de 10/12/2026, nenhuma das 161 ações com nota está na sua faixa.",
    );
    expect(fraseDaVarredura({ data: "2026-12-10", comNota: 161, naFaixa: [acao("WEGE3")] })).toBe(
      "Pelo fechamento de 10/12/2026, 1 das 161 ações com nota está na sua faixa.",
    );
    expect(fraseDaVarredura({ data: "2026-12-10", comNota: 161, naFaixa: [acao("WEGE3"), acao("ITSA4")] })).toBe(
      "Pelo fechamento de 10/12/2026, 2 das 161 ações com nota estão na sua faixa.",
    );
    expect(fraseDaVarredura({ data: "2026-12-10", comNota: 1, naFaixa: [] })).toBe(
      "Pelo fechamento de 10/12/2026, a única ação com nota não está na sua faixa.",
    );
    expect(fraseDaVarredura({ data: "2026-12-10", comNota: 0, naFaixa: [] })).toBe(
      "Pelo fechamento de 10/12/2026, nenhuma ação teve nota ainda.",
    );
  });

  it("fraseDaRegua: o CDI e o IPCA que entraram, com duas casas; sem os dois, nada", () => {
    expect(fraseDaRegua({ cdi: 14.9, ipca: 4.46 })).toBe("Na régua do dia: CDI de 14,90% ao ano e IPCA de 4,46% em 12 meses.");
    expect(fraseDaRegua({ cdi: 14.9, ipca: null })).toBe("Na régua do dia: CDI de 14,90% ao ano.");
    expect(fraseDaRegua({ cdi: null, ipca: null })).toBeNull();
  });

  it("a ajuda da faixa usa os limites do veredito da calculadora", () => {
    expect(AJUDA_DA_FAIXA).toBe("A partir de 65 a calculadora chama de “Boa oportunidade”; de 40 a 64, “Aguardar”.");
  });

  it("resumoDaFaixa: como o e-mail fala", () => {
    expect(resumoDaFaixa({ notaMinima: 65, notaMaxima: 100, objetivo: "dividendos", periodo: "1a" })).toBe(
      "nota de 65 a 100, dividendos, 1 ano",
    );
  });
});
