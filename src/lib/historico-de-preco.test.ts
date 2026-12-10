import { describe, expect, it } from "vitest";
import { lerHistorico, periodosComGrafico, pontosDasVelas, pontosDoPeriodo, type HistoricoDePreco } from "./historico-de-preco";

const DIA_S = 86_400;
const HOJE = "2026-12-10";
const HOJE_S = Date.parse(`${HOJE}T13:00:00Z`) / 1000;

/** um ponto por dia (ou por semana), de `n` passos atrás até hoje, com o fechamento subindo 1 por passo */
function serie(n: number, passoEmDias: number) {
  return pontosDasVelas(
    Array.from({ length: n + 1 }, (_, i) => ({ date: HOJE_S - (n - i) * passoEmDias * DIA_S, close: 10 + i })),
  );
}

const AGORA = { preco: 99, dia: HOJE };

describe("pontosDasVelas", () => {
  it("um ponto por dia, do mais antigo pro mais novo, sem preço zero ou faltando, com 2 casas", () => {
    const pontos = pontosDasVelas([
      { date: HOJE_S, close: 40.123 },
      { date: HOJE_S - DIA_S, close: 39 },
      { date: HOJE_S - 2 * DIA_S, close: 0 },
      { date: HOJE_S - 3 * DIA_S, close: null },
      { date: null, close: 30 },
      { date: HOJE_S - DIA_S + 60, close: 38 }, // o mesmo dia de novo: fica o último que veio
    ]);
    expect(pontos).toEqual([
      ["2026-12-09", 38],
      ["2026-12-10", 40.12],
    ]);
    expect(pontosDasVelas(null)).toEqual([]);
  });
});

describe("pontosDoPeriodo", () => {
  const historico: HistoricoDePreco = { diario: serie(92, 1), semanal: serie(52 * 12, 7) };

  it("30 dias e 3 meses saem da diária; o preço de agora fica no lugar do fechamento de hoje", () => {
    const trinta = pontosDoPeriodo(historico, "30d", AGORA)!;
    expect(trinta[0]![0]).toBe("2026-11-10");
    expect(trinta).toHaveLength(31);
    expect(trinta.at(-1)).toEqual([HOJE, 99]);
    expect(pontosDoPeriodo(historico, "3m", AGORA)).toHaveLength(92);
  });

  it("de 1 ano em diante, a semanal; a semana de agora termina no preço de agora", () => {
    const ano = pontosDoPeriodo(historico, "1a", AGORA)!;
    expect(ano.length).toBeGreaterThanOrEqual(52);
    expect(ano.at(-1)).toEqual([HOJE, 99]);
    expect(pontosDoPeriodo(historico, "10a", AGORA)!.length).toBeGreaterThan(500);
    expect(pontosDoPeriodo(historico, "tudo", AGORA)).toHaveLength(52 * 12 + 1);
  });

  it("sem a vela de hoje (a bolsa ainda não fechou), o preço de agora entra como ponto novo", () => {
    const ateOntem: HistoricoDePreco = { diario: serie(92, 1).slice(0, -1), semanal: null };
    const trinta = pontosDoPeriodo(ateOntem, "30d", AGORA)!;
    expect(trinta.at(-2)![0]).toBe("2026-12-09");
    expect(trinta.at(-1)).toEqual([HOJE, 99]);
  });

  it("série que não cobre o período, ou sem a semanal (plano gratuito), não desenha", () => {
    const curto: HistoricoDePreco = { diario: serie(20, 1), semanal: serie(52 * 4, 7) };
    expect(pontosDoPeriodo(curto, "30d", AGORA)).toBeNull();
    expect(pontosDoPeriodo(curto, "5a", AGORA)).toBeNull();
    // 4 anos de bolsa: "tudo" é o que tem
    expect(pontosDoPeriodo(curto, "tudo", AGORA)).toHaveLength(52 * 4 + 1);

    const gratuito: HistoricoDePreco = { diario: serie(92, 1), semanal: null };
    expect([...periodosComGrafico(gratuito, ["30d", "3m", "1a", "5a", "10a", "tudo"], AGORA)]).toEqual(["30d", "3m"]);
  });
});

describe("lerHistorico", () => {
  it("aceita o que a rota manda e recusa o que não parece histórico", () => {
    const certo = { diario: [["2026-12-10", 40]], semanal: null };
    expect(lerHistorico(certo)).toEqual(certo);
    expect(lerHistorico({ diario: [["2026-12-10", 40]], semanal: [["2026-12-07", 39]] })?.semanal).toHaveLength(1);
    expect(lerHistorico({ diario: [["2026-12-10", "40"]], semanal: null })).toBeNull();
    expect(lerHistorico({ semanal: null })).toBeNull();
    expect(lerHistorico(undefined)).toBeNull();
    // semanal estranha não derruba a diária
    expect(lerHistorico({ diario: [], semanal: "x" })).toEqual({ diario: [], semanal: null });
  });
});
