import { describe, expect, it } from "vitest";
import { evolucaoDaCarteira, resumoDaCarteira, type Investimento, type Lancamento, type MesDaCarteira } from "@/domain";
import {
  alternarTipo,
  casaComBusca,
  coresDosTipos,
  fatiasPorInvestimento,
  fatiasPorTipo,
  filtrarPorTipos,
  inicioDoPeriodo,
  janelaDoPeriodo,
  nomesDosTipos,
  normalizarBusca,
  ordenarAvaliacoes,
  textoDoPeriodo,
  tiposDaCarteira,
} from "./filtros";

let id = 0;
const l = (dados: Omit<Lancamento, "id">): Lancamento => ({ id: `l${String(++id).padStart(4, "0")}`, ...dados });
const inv = (dados: Partial<Investimento> & Pick<Investimento, "classe">): Investimento => ({
  id: `i${++id}`,
  lancamentos: [],
  cotacoes: [],
  ...dados,
});

const HOJE = "2026-11-26";

const mes = (m: string, patrimonio: number, extra: Partial<MesDaCarteira> = {}): MesDaCarteira => ({
  mes: m,
  data: `${m}-28`,
  aplicado: patrimonio,
  patrimonio,
  aportes: 0,
  resgates: 0,
  proventos: 0,
  ...extra,
});

describe("período", () => {
  it("conta os meses com o de hoje", () => {
    expect(inicioDoPeriodo("3m", HOJE)).toBe("2026-09");
    expect(inicioDoPeriodo("6m", HOJE)).toBe("2026-06");
    expect(inicioDoPeriodo("12m", HOJE)).toBe("2025-12");
    expect(inicioDoPeriodo("ano", HOJE)).toBe("2026-01");
    expect(inicioDoPeriodo("tudo", HOJE)).toBeNull();
    expect(textoDoPeriodo("ano", HOJE)).toBe("em 2026");
  });

  it("rendeu = fim − começo − o que entrou + o que saiu + proventos", () => {
    const evolucao = [
      mes("2026-07", 1000, { aportes: 1000 }),
      mes("2026-08", 1050),
      mes("2026-09", 1600, { aportes: 500 }),
      mes("2026-10", 1500, { resgates: 200, proventos: 30 }),
      mes("2026-11", 1580),
    ];
    const j = janelaDoPeriodo(evolucao, "3m", HOJE);
    expect(j.meses.map((m) => m.mes)).toEqual(["2026-09", "2026-10", "2026-11"]);
    expect(j.inicial).toBe(1050);
    expect(j.final).toBe(1580);
    expect(j.aportes).toBe(500);
    expect(j.resgates).toBe(200);
    expect(j.proventos).toBe(30);
    // 1580 − 1050 − 500 + 200 + 30
    expect(j.rendeu).toBe(260);
    expect(j.rendeuPct).toBeCloseTo(260 / 1550, 10);
  });

  it("janela maior que a carteira: começa do zero, com tudo dentro", () => {
    const evolucao = [mes("2026-10", 1000, { aportes: 1000 }), mes("2026-11", 1100)];
    const j = janelaDoPeriodo(evolucao, "12m", HOJE);
    expect(j.meses).toHaveLength(2);
    expect(j.inicial).toBe(0);
    expect(j.rendeu).toBe(100);
    expect(j.rendeuPct).toBeCloseTo(0.1, 10);
  });

  it("sem nada aplicado não inventa porcentagem", () => {
    expect(janelaDoPeriodo([], "6m", HOJE)).toMatchObject({ meses: [], rendeu: 0, rendeuPct: null });
  });

  it('"Tudo" bate com o ganho total do resumo', () => {
    const carteira = [
      inv({
        classe: "acao",
        codigo: "ABCD3",
        lancamentos: [
          l({ tipo: "compra", data: "2026-02-10", quantidade: 10, preco: 20, custos: 1 }),
          l({ tipo: "venda", data: "2026-06-10", quantidade: 4, preco: 30, custos: 1 }),
          l({ tipo: "provento", data: "2026-08-15", valor: 12 }),
        ],
        cotacoes: [{ data: "2026-11-20", valor: 26 }],
      }),
      inv({
        classe: "renda_fixa",
        subtipo: "cdb",
        lancamentos: [l({ tipo: "compra", data: "2026-03-05", valor: 1000 })],
        cotacoes: [{ data: "2026-11-01", valor: 1063.4 }],
      }),
    ];
    const resumo = resumoDaCarteira(carteira, HOJE);
    const j = janelaDoPeriodo(evolucaoDaCarteira(carteira, HOJE), "tudo", HOJE);
    expect(j.final).toBe(resumo.patrimonio);
    expect(j.rendeu).toBeCloseTo(resumo.resultado, 2);
  });
});

describe("tipos", () => {
  const acao = inv({ classe: "acao", codigo: "ABCD3", lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 10, preco: 10 })] });
  const fii = inv({ classe: "fii", codigo: "ABCD11", lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 10, preco: 50 })] });
  const cdb = inv({ classe: "renda_fixa", subtipo: "cdb", lancamentos: [l({ tipo: "compra", data: "2026-01-10", valor: 300 })] });
  const vendida = inv({
    classe: "cripto",
    codigo: "ABC",
    lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 1, preco: 10 }), l({ tipo: "venda", data: "2026-02-10", quantidade: 1, preco: 12 })],
  });
  const todos = [acao, fii, cdb, vendida];

  it("na ordem do valor; sem valor hoje, no fim", () => {
    const resumo = resumoDaCarteira(todos, HOJE);
    expect(tiposDaCarteira(todos, resumo.porClasse)).toEqual(["fii", "renda_fixa", "acao", "cripto"]);
  });

  it("nenhum marcado = todos", () => {
    expect(filtrarPorTipos(todos, new Set())).toHaveLength(4);
    expect(filtrarPorTipos(todos, new Set(["acao", "fii"])).map((i) => i.classe)).toEqual(["acao", "fii"]);
  });

  it("marcar o último que faltava (ou desmarcar o único) volta pra todos", () => {
    const tipos = ["acao", "fii", "renda_fixa"] as const;
    expect([...alternarTipo(new Set(), "acao", tipos)]).toEqual(["acao"]);
    expect([...alternarTipo(new Set(["acao"]), "acao", tipos)]).toEqual([]);
    expect([...alternarTipo(new Set(["acao", "fii"]), "renda_fixa", tipos)]).toEqual([]);
  });

  it("junta os nomes como se fala", () => {
    expect(nomesDosTipos(["acao"])).toBe("Ações");
    expect(nomesDosTipos(["acao", "fii"])).toBe("Ações e Fundos imobiliários");
    expect(nomesDosTipos(["acao", "fii", "tesouro"])).toBe("Ações, Fundos imobiliários e Tesouro Direto");
  });
});

describe("a pizza", () => {
  const compra = (valor: number) => [l({ tipo: "compra", data: "2026-01-10", valor })];
  // 8 tipos, do maior pro menor: 800, 700, … 100
  const classes = ["tesouro", "renda_fixa", "fundo", "previdencia", "outro", "acao", "fii", "cripto"] as const;
  const carteira = classes.map((classe, i) => {
    const valor = (8 - i) * 100;
    if (classe === "acao" || classe === "fii" || classe === "cripto")
      return inv({ classe, codigo: "ABCD3", lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 1, preco: valor })] });
    return inv({ classe, nome: classe, subtipo: classe === "renda_fixa" ? "cdb" : classe === "tesouro" ? "selic" : undefined, lancamentos: compra(valor) });
  });
  const resumo = resumoDaCarteira(carteira, HOJE);
  const cores = coresDosTipos(resumo.porClasse);

  it("os 6 maiores tipos têm cor própria; do 7º em diante, cinza", () => {
    expect([...cores.values()]).toEqual([1, 2, 3, 4, 5, 6, "cinza", "cinza"]);
  });

  it("a cor segue o tipo, não a posição: filtrar não repinta quem fica", () => {
    const filtrado = resumoDaCarteira(filtrarPorTipos(carteira, new Set(["fundo", "fii", "tesouro"])), HOJE);
    const fatias = fatiasPorTipo(filtrado, cores);
    expect(fatias.map((f) => [f.classe, f.cor])).toEqual([
      ["tesouro", 1],
      ["fundo", 3],
      ["fii", "cinza"],
    ]);
  });

  it("as porcentagens fecham 100 e as cinzas vão juntas pro fim", () => {
    const fatias = fatiasPorTipo(resumo, cores);
    expect(fatias.reduce((s, f) => s + f.pct, 0)).toBe(100);
    expect(fatias.reduce((s, f) => s + f.fracao, 0)).toBeCloseTo(1, 10);
    expect(fatias.slice(-2).every((f) => f.cor === "cinza")).toBe(true);
    expect(fatias[0]).toMatchObject({ nome: "Tesouro Direto", detalhe: "1 investimento", pct: 22 });
  });

  it("por investimento: juntos por tipo, cada um na cor do tipo, os menores somados", () => {
    const tres = [
      inv({ classe: "acao", codigo: "AAAA3", lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 1, preco: 100 })] }),
      inv({ classe: "renda_fixa", subtipo: "cdb", lancamentos: compra(500) }),
      inv({ classe: "acao", codigo: "BBBB3", lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 1, preco: 300 })] }),
      inv({ classe: "acao", codigo: "CCCC3", lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 1, preco: 50 })] }),
      inv({ classe: "acao", codigo: "DDDD3", lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 1, preco: 40 })] }),
    ];
    const r = resumoDaCarteira(tres, HOJE);
    const c = coresDosTipos(r.porClasse);
    const fatias = fatiasPorInvestimento(r, c, 3);
    // ações (490) passam a renda fixa (500)? não: 500 > 490 — a renda fixa é o tipo 1
    expect(fatias.map((f) => [f.nome, f.cor])).toEqual([
      ["CDB", 1],
      ["BBBB3", 2],
      ["AAAA3", 2],
      ["Os menores", "cinza"],
    ]);
    expect(fatias[3]).toMatchObject({ valor: 90, detalhe: "2 investimentos somados" });
    expect(fatias.reduce((s, f) => s + f.pct, 0)).toBe(100);
  });
});

describe("a lista", () => {
  const resumo = resumoDaCarteira(
    [
      inv({
        classe: "acao",
        codigo: "ZZZZ3",
        lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 10, preco: 10 })],
        cotacoes: [{ data: "2026-11-20", valor: 9 }],
      }),
      inv({
        classe: "acao",
        codigo: "AAAA3",
        lancamentos: [l({ tipo: "compra", data: "2026-01-10", quantidade: 1, preco: 50 })],
        cotacoes: [{ data: "2026-11-20", valor: 80 }],
      }),
      inv({ classe: "tesouro", subtipo: "ipca", indexador: "ipca", taxa: 0.06, emissor: "Tesouro", lancamentos: [l({ tipo: "compra", data: "2026-01-10", valor: 500 })] }),
    ],
    HOJE,
  );
  const titulos = (lista: typeof resumo.avaliacoes) => lista.map((a) => a.investimento.codigo ?? a.investimento.subtipo);

  it("ordena por valor, pelo que mais rendeu e por nome", () => {
    expect(titulos(ordenarAvaliacoes(resumo.avaliacoes, "valor"))).toEqual(["ipca", "ZZZZ3", "AAAA3"]);
    expect(titulos(ordenarAvaliacoes(resumo.avaliacoes, "ganho"))).toEqual(["AAAA3", "ipca", "ZZZZ3"]);
    expect(titulos(ordenarAvaliacoes(resumo.avaliacoes, "nome"))[0]).toBe("AAAA3");
  });

  it("busca sem acento, sem caixa e por pedaços", () => {
    expect(normalizarBusca("  Tésouro   IPCA+ ")).toBe("tesouro ipca+");
    const [zzzz, aaaa, tesouro] = resumo.avaliacoes;
    expect(casaComBusca(zzzz!, "zzzz")).toBe(true);
    expect(casaComBusca(aaaa!, "zzzz")).toBe(false);
    expect(casaComBusca(tesouro!, "ipca tesouro")).toBe(true);
    expect(casaComBusca(zzzz!, "acoes")).toBe(true);
    expect(casaComBusca(zzzz!, "")).toBe(true);
  });
});
