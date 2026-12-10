import { describe, expect, it } from "vitest";
import { balancoDoPeriodo, evolucaoDaCarteira, type Investimento, type Lancamento } from "@/domain";
import {
  chaveAoTrocarDeEscala,
  chaveDoMes,
  chavesDoBalanco,
  linhasPorInvestimento,
  linhasPorTipo,
  nomeDoMes,
  periodoDoBalanco,
  resultadoPorMes,
  separarGanhosEPerdas,
} from "./balanco";

const hoje = "2026-11-27";

let id = 0;
const l = (dados: Omit<Lancamento, "id">): Lancamento => ({ id: `l${String(++id).padStart(4, "0")}`, ...dados });
const inv = (dados: Partial<Investimento> & Pick<Investimento, "classe">): Investimento => ({
  id: `i${++id}`,
  lancamentos: [],
  cotacoes: [],
  ...dados,
});

describe("os períodos", () => {
  it("mês, semestre e ano: o nome, o primeiro e o último dia", () => {
    expect(periodoDoBalanco("mes", "2026-10", hoje)).toMatchObject({
      de: "2026-10-01",
      ate: "2026-10-31",
      nome: "outubro de 2026",
      emAndamento: false,
      meses: ["2026-10"],
    });
    expect(periodoDoBalanco("semestre", "2026-1", hoje)).toMatchObject({
      de: "2026-01-01",
      ate: "2026-06-30",
      nome: "1º semestre de 2026",
      meses: ["2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"],
    });
    expect(periodoDoBalanco("ano", "2025", hoje)).toMatchObject({ de: "2025-01-01", ate: "2025-12-31", nome: "2025", emAndamento: false });
  });

  it("o período de hoje vai até hoje, e só com os meses que já começaram", () => {
    expect(periodoDoBalanco("mes", "2026-11", hoje)).toMatchObject({ ate: hoje, emAndamento: true, nome: "novembro de 2026" });
    const semestre = periodoDoBalanco("semestre", "2026-2", hoje);
    expect(semestre).toMatchObject({ de: "2026-07-01", ate: hoje, emAndamento: true, nome: "2º semestre de 2026" });
    expect(semestre.meses).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
    // no último dia do mês, o mês já acabou
    expect(periodoDoBalanco("mes", "2026-11", "2026-11-30").emAndamento).toBe(false);
  });

  it("dá pra ver do período do primeiro investimento até o de hoje", () => {
    expect(chavesDoBalanco("mes", "2026-08", hoje)).toEqual(["2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(chavesDoBalanco("semestre", "2025-05", hoje)).toEqual(["2025-1", "2025-2", "2026-1", "2026-2"]);
    expect(chavesDoBalanco("ano", "2024-12", hoje)).toEqual(["2024", "2025", "2026"]);
    expect(chavesDoBalanco("mes", null, hoje)).toEqual(["2026-11"]);
  });

  it("trocar de escala abre o período que contém o que estava aberto", () => {
    const outubro = periodoDoBalanco("mes", "2026-10", hoje);
    expect(chaveAoTrocarDeEscala(outubro, "ano")).toBe("2026");
    expect(chaveAoTrocarDeEscala(outubro, "semestre")).toBe("2026-2");
    expect(chaveAoTrocarDeEscala(periodoDoBalanco("semestre", "2026-1", hoje), "mes")).toBe("2026-06");
    expect(chaveAoTrocarDeEscala(periodoDoBalanco("ano", "2026", hoje), "mes")).toBe("2026-11");
    expect(chaveDoMes("semestre", "2026-06")).toBe("2026-1");
    expect(nomeDoMes("2026-03")).toBe("março de 2026");
  });
});

describe("onde ganhou, onde perdeu", () => {
  const acao = inv({
    classe: "acao",
    codigo: "ABCD3",
    lancamentos: [l({ tipo: "compra", data: "2026-09-10", quantidade: 100, preco: 10 })],
    cotacoes: [
      { data: "2026-09-30", valor: 11 },
      { data: "2026-10-31", valor: 9.5 },
    ],
  });
  const fii = inv({
    classe: "fii",
    codigo: "ABCD11",
    lancamentos: [l({ tipo: "compra", data: "2026-09-01", quantidade: 10, preco: 100 })],
    cotacoes: [
      { data: "2026-09-30", valor: 100 },
      { data: "2026-10-31", valor: 104 },
    ],
  });
  const outraAcao = inv({
    classe: "acao",
    codigo: "WXYZ3",
    lancamentos: [l({ tipo: "compra", data: "2026-09-01", quantidade: 10, preco: 20 })],
    cotacoes: [
      { data: "2026-09-30", valor: 20 },
      { data: "2026-10-31", valor: 23 },
    ],
  });
  const parada = inv({ classe: "etf", codigo: "ETFX11", lancamentos: [l({ tipo: "compra", data: "2026-08-03", quantidade: 1, preco: 50 })] });
  const todos = [acao, fii, outraAcao, parada];
  const outubro = balancoDoPeriodo(todos, "2026-10-01", "2026-10-31");

  it("por investimento: lucros do maior pro menor, prejuízos do maior pro menor, e os que ficaram no zero à parte", () => {
    const g = separarGanhosEPerdas(linhasPorInvestimento(outubro));
    expect(g.ganhos.map((x) => [x.nome, x.resultado])).toEqual([
      ["ABCD11", 40],
      ["WXYZ3", 30],
    ]);
    expect(g.perdas.map((x) => [x.nome, x.resultado])).toEqual([["ABCD3", -150]]);
    expect(g.zeradas.map((x) => [x.nome, x.semPrecoNovo])).toEqual([["ETFX11", 1]]);
    expect([g.totalGanhos, g.totalPerdas]).toEqual([70, -150]);
    expect(g.ganhos[0]).toMatchObject({ investimentoId: fii.id, detalhe: "Fundo imobiliário" });
  });

  it("por tipo: a soma dos investimentos do tipo, com a % sobre a base somada", () => {
    const porTipo = linhasPorTipo(outubro);
    const acoes = porTipo.find((x) => x.classe === "acao")!;
    // ABCD3 −150 de 1.100 e WXYZ3 +30 de 200
    expect(acoes).toMatchObject({ nome: "Ações", detalhe: "2 investimentos", resultado: -120 });
    expect(acoes.resultadoPct).toBeCloseTo(-120 / 1300, 10);
    expect(acoes.investimentoId).toBeUndefined();
    const total = porTipo.reduce((s, x) => s + x.resultado, 0);
    expect(total).toBeCloseTo(outubro.resultado, 2);
  });
});

describe("mês a mês dentro do semestre ou do ano", () => {
  it("cada mês dá o mesmo resultado do balanço daquele mês; antes da carteira, zero", () => {
    const cdb = inv({
      classe: "renda_fixa",
      subtipo: "cdb",
      indexador: "prefixado",
      taxa: 0.12,
      lancamentos: [l({ tipo: "compra", data: "2026-08-05", valor: 1000 }), l({ tipo: "compra", data: "2026-10-01", valor: 500 })],
    });
    const acao = inv({
      classe: "acao",
      codigo: "ABCD3",
      lancamentos: [l({ tipo: "compra", data: "2026-09-10", quantidade: 10, preco: 10 }), l({ tipo: "provento", data: "2026-10-15", valor: 3 })],
      cotacoes: [{ data: "2026-10-20", valor: 9 }],
    });
    const evolucao = evolucaoDaCarteira([cdb, acao], hoje);
    const semestre = periodoDoBalanco("semestre", "2026-2", hoje);
    const meses = resultadoPorMes(evolucao, semestre.meses);
    expect(meses.map((m) => m.mes)).toEqual(semestre.meses);
    expect(meses[0]).toEqual({ mes: "2026-07", resultado: 0 });
    for (const m of meses.slice(1)) {
      const p = periodoDoBalanco("mes", m.mes, hoje);
      expect(m.resultado, m.mes).toBeCloseTo(balancoDoPeriodo([cdb, acao], p.de, p.ate).resultado, 2);
    }
    // e a soma dos meses é o semestre inteiro
    const doSemestre = balancoDoPeriodo([cdb, acao], semestre.de, semestre.ate).resultado;
    expect(meses.reduce((s, m) => s + m.resultado, 0)).toBeCloseTo(doSemestre, 1);
  });
});
