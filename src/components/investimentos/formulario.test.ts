import { describe, expect, it } from "vitest";
import type { Investimento } from "@/domain";
import { ApiError } from "@/lib/api";
import {
  errosDoServidor,
  montarAlteracao,
  montarLancamento,
  montarNovo,
  rascunhoDe,
  rascunhoDeLancamento,
  rascunhoVazio,
  totalDigitado,
} from "./formulario";

const hoje = "2026-11-26";

describe("adicionar um investimento", () => {
  it("ação: o código vai em maiúsculas e a compra no mesmo pedido", () => {
    const r = { ...rascunhoVazio("acao", hoje), codigo: "abcd3", data: "2026-03-10", quantidade: 10, preco: 32.15, custos: 4.9 };
    expect(montarNovo(r, hoje)).toEqual({
      ok: true,
      valor: {
        classe: "acao",
        codigo: "ABCD3",
        lancamento: { tipo: "compra", data: "2026-03-10", quantidade: 10, preco: 32.15, custos: 4.9 },
        cotacao: undefined,
      },
    });
  });

  it("ação sem código nem compra: cada campo diz o que falta", () => {
    const r = montarNovo(rascunhoVazio("acao", hoje), hoje);
    expect(r).toEqual({
      ok: false,
      erros: {
        codigo: "Informe o código (ex.: ABCD3)",
        quantidade: "Informe a quantidade",
        preco: "Informe o preço de cada unidade",
      },
    });
  });

  it("CDB a 110% do CDI: a taxa digitada em % vira a fração do domínio", () => {
    const r = { ...rascunhoVazio("renda_fixa", hoje), subtipo: "cdb", emissor: "Banco do exemplo", taxaPct: 110, valor: 1000 };
    const montado = montarNovo(r, hoje);
    expect(montado.ok && montado.valor).toMatchObject({ classe: "renda_fixa", subtipo: "cdb", indexador: "cdi", taxa: 1.1 });
  });

  it("renda fixa 'vou informar o saldo': sem indexador nem taxa, e o saldo de hoje entra como cotação", () => {
    const r = { ...rascunhoVazio("renda_fixa", hoje), subtipo: "lci", rende: "saldo" as const, taxaPct: 95, valor: 1000, hoje: 1043.5 };
    const montado = montarNovo(r, hoje);
    expect(montado.ok && montado.valor).toEqual({
      classe: "renda_fixa",
      subtipo: "lci",
      lancamento: { tipo: "compra", data: hoje, valor: 1000 },
      cotacao: { data: hoje, valor: 1043.5 },
    });
  });

  it("Tesouro IPCA+: o indexador vem do título", () => {
    const r = { ...rascunhoVazio("tesouro", hoje), subtipo: "ipca", taxaPct: 6.21, vencimento: "2035-05-15", valor: 500 };
    const montado = montarNovo(r, hoje);
    expect(montado.ok && montado.valor).toMatchObject({ indexador: "ipca", taxa: 0.0621, vencimento: "2035-05-15" });
  });

  it("data depois de hoje e preço de hoje zerado são recusados no campo", () => {
    const r = { ...rascunhoVazio("acao", hoje), codigo: "ABCD3", data: "2026-11-27", quantidade: 1, preco: 10, hoje: 0 };
    const montado = montarNovo(r, hoje);
    expect(montado.ok).toBe(false);
    expect(!montado.ok && montado.erros).toEqual({
      data: "A data não pode ser depois de hoje",
      hoje: "O preço precisa ser maior que zero",
    });
  });
});

describe("editar", () => {
  const cdb: Investimento = {
    id: "i1",
    classe: "renda_fixa",
    subtipo: "cdb",
    emissor: "Banco",
    indexador: "ipca",
    taxa: 0.0621,
    vencimento: "2030-01-15",
    lancamentos: [],
    cotacoes: [],
  };

  it("começa com o que está gravado, com a taxa em %", () => {
    expect(rascunhoDe(cdb, hoje)).toMatchObject({ subtipo: "cdb", emissor: "Banco", rende: "ipca", taxaPct: 6.21, vencimento: "2030-01-15" });
  });

  it("o que ficou vazio vai como null (é o que limpa)", () => {
    const r = { ...rascunhoDe(cdb, hoje), emissor: "", vencimento: "" };
    expect(montarAlteracao(r)).toEqual({
      ok: true,
      valor: { codigo: null, nome: null, subtipo: "cdb", emissor: null, indexador: "ipca", taxa: 0.0621, vencimento: null },
    });
  });
});

describe("uma operação", () => {
  it("venda de ação: quantidade, preço e taxas", () => {
    const r = { ...rascunhoDeLancamento(hoje), tipo: "venda" as const, quantidade: 5, preco: 40, custos: 2 };
    expect(montarLancamento(r, "acao", hoje)).toEqual({
      ok: true,
      valor: { lancamento: { tipo: "venda", data: hoje, quantidade: 5, preco: 40, custos: 2 }, zerarSaldo: false },
    });
  });

  it("resgate de tudo zera o saldo no dia; provento não leva taxa", () => {
    const resgate = { ...rascunhoDeLancamento(hoje), tipo: "venda" as const, valor: 1200, resgatouTudo: true };
    expect(montarLancamento(resgate, "fundo", hoje)).toMatchObject({ ok: true, valor: { zerarSaldo: true } });
    const provento = { ...rascunhoDeLancamento(hoje), tipo: "provento" as const, valor: 12.3, custos: 1 };
    expect(montarLancamento(provento, "fii", hoje)).toEqual({
      ok: true,
      valor: { lancamento: { tipo: "provento", data: hoje, valor: 12.3 }, zerarSaldo: false },
    });
  });

  it("o total enquanto digita: a compra soma as taxas, a venda desconta", () => {
    expect(totalDigitado(10, 32.15, 4.9, "compra")).toBe(326.4);
    expect(totalDigitado(10, 32.15, 4.9, "venda")).toBe(316.6);
    expect(totalDigitado(undefined, 32.15, 0, "compra")).toBeNull();
  });
});

describe("erros da API", () => {
  it("cada `details` cai no campo do rascunho", () => {
    const erro = new ApiError(400, "VALIDACAO", "Confira os campos destacados.", {
      "lancamento.quantidade": "Informe a quantidade",
      "cotacao.valor": "O preço precisa ser maior que zero",
      taxa: "Informe entre 1% e 300% do CDI",
      indexador: "Escolha como rende",
    });
    expect(errosDoServidor(erro)).toEqual({
      quantidade: "Informe a quantidade",
      hoje: "O preço precisa ser maior que zero",
      taxaPct: "Informe entre 1% e 300% do CDI",
      rende: "Escolha como rende",
    });
    expect(errosDoServidor(new ApiError(0, "rede", "sem rede"))).toBeNull();
  });
});
