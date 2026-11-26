import { describe, expect, it } from "vitest";
import { formatarDecimal, lerDecimal, sanearDigitacao } from "./decimal";

describe("lerDecimal", () => {
  it("vírgula é decimal; pontos antes dela são milhar", () => {
    expect(lerDecimal("32,15")).toBe(32.15);
    expect(lerDecimal("1.234,5")).toBe(1234.5);
    expect(lerDecimal("0,00012345")).toBe(0.00012345);
    expect(lerDecimal("R$ 1.000.000,00")).toBe(1000000);
    expect(lerDecimal("110%")).toBe(110);
  });

  it("ponto sozinho é decimal quando não pode ser milhar", () => {
    expect(lerDecimal("0.5")).toBe(0.5);
    expect(lerDecimal("32.15")).toBe(32.15);
    expect(lerDecimal("0.123")).toBe(0.123);
    expect(lerDecimal(".5")).toBe(0.5);
  });

  it("ponto seguido de 3 dígitos depois de um número que não é zero é milhar", () => {
    expect(lerDecimal("1.234")).toBe(1234);
    expect(lerDecimal("1.000.000")).toBe(1000000);
  });

  it("vazio ou sem dígito ainda não é número", () => {
    expect(lerDecimal("")).toBeUndefined();
    expect(lerDecimal(",")).toBeUndefined();
    expect(lerDecimal("abc")).toBeUndefined();
  });

  it("sinal de menos só quando o campo aceita", () => {
    expect(lerDecimal("-0,5")).toBe(0.5);
    expect(lerDecimal("-0,5", { negativo: true })).toBe(-0.5);
    expect(lerDecimal("−0,05", { negativo: true })).toBe(-0.05);
  });
});

describe("formatar e sanear", () => {
  it("formata em pt-BR sem zeros sobrando", () => {
    expect(formatarDecimal(1234.5, 2)).toBe("1.234,5");
    expect(formatarDecimal(0.00012345, 8)).toBe("0,00012345");
    expect(formatarDecimal(10, 8)).toBe("10");
  });

  it("enquanto digita, fica só o que pode ser número", () => {
    expect(sanearDigitacao("R$ 12,3a")).toBe("12,3");
    expect(sanearDigitacao("-1,5", { negativo: true })).toBe("-1,5");
    expect(sanearDigitacao("-1,5")).toBe("1,5");
  });
});
