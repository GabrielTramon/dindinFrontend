import { describe, expect, it } from "vitest";
import type { NotaDaBolsa } from "@/lib/api-bolsa";
import { filtrarNotas, lerCamposDoFiltro, periodoDoFiltro } from "./filtro";

// códigos de mentira, como em todo exemplo do site
const ACOES: NotaDaBolsa[] = [
  { codigo: "ABCD3", nome: "Abcd", nota: 82, dy: 4 },
  { codigo: "EFGH4", nome: "Efgh", nota: 71, dy: 9.5 },
  { codigo: "IJKL3", nome: "Ijkl", nota: 71, dy: null },
  { codigo: "MNOP3", nome: null, nota: 40, dy: 12 },
];

describe("periodoDoFiltro", () => {
  it("os períodos de anos viram 1 ano (a varredura não tem); os outros ficam", () => {
    expect(["30d", "3m", "1a", "5a", "10a", "tudo"].map((p) => periodoDoFiltro(p as never))).toEqual([
      "30d",
      "3m",
      "1a",
      "1a",
      "1a",
      "1a",
    ]);
  });
});

describe("lerCamposDoFiltro", () => {
  it("vazio é sem mínimo; o DY aceita vírgula", () => {
    expect(lerCamposDoFiltro({ nota: "", dy: "" })).toEqual({ notaMinima: undefined, dyMinimo: undefined, erros: {} });
    expect(lerCamposDoFiltro({ nota: "70", dy: "6,5" })).toEqual({ notaMinima: 70, dyMinimo: 6.5, erros: {} });
  });

  it("nota fora de 0 a 100 ou com casas, e DY negativo, são erro e não filtram", () => {
    for (const nota of ["101", "-1", "70,5", "abc"]) {
      const r = lerCamposDoFiltro({ nota, dy: "" });
      expect(r.erros.nota, nota).toBe("A nota vai de 0 a 100, sem casas.");
      expect(r.notaMinima).toBeUndefined();
    }
    expect(lerCamposDoFiltro({ nota: "", dy: "-2" }).erros.dy).toBe("O DY não pode ser negativo.");
  });
});

describe("filtrarNotas", () => {
  it("nota a partir de X, na ordem da nota (empate por código)", () => {
    expect(filtrarNotas(ACOES, { notaMinima: 71, ordem: "nota" }).map((a) => a.codigo)).toEqual(["ABCD3", "EFGH4", "IJKL3"]);
  });

  it("DY a partir de X: quem não tem DY informado sai; ordem por DY, empate pela nota", () => {
    expect(filtrarNotas(ACOES, { dyMinimo: 4, ordem: "dy" }).map((a) => a.codigo)).toEqual(["MNOP3", "EFGH4", "ABCD3"]);
    expect(filtrarNotas(ACOES, { notaMinima: 70, dyMinimo: 6, ordem: "nota" }).map((a) => a.codigo)).toEqual(["EFGH4"]);
    // DY mínimo zero não tira ninguém
    expect(filtrarNotas(ACOES, { dyMinimo: 0, ordem: "nota" })).toHaveLength(4);
  });

  it("não mexe na lista de entrada", () => {
    const copia = structuredClone(ACOES);
    filtrarNotas(ACOES, { ordem: "dy" });
    expect(ACOES).toEqual(copia);
  });
});
