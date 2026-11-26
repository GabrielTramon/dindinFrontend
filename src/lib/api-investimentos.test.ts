import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API_URL, ApiError } from "./api";
import {
  alterarInvestimento,
  criarInvestimento,
  definirCotacao,
  excluirInvestimento,
  listarInvestimentos,
  registrarLancamento,
  removerCotacao,
  removerLancamento,
  substituirLancamento,
} from "./api-investimentos";

/*
  O contrato com o módulo `investimentos` do dindinBackend: caminho, método e
  corpo de cada rota; `null` da API vira ausente no domínio (e o ausente nem sai
  do navegador); resposta fora do formato vira erro, nunca um investimento
  pela metade. O fetch é um dublê: nada sai pra rede.
*/

interface Chamada {
  url: string;
  metodo: string;
  headers: Record<string, string>;
  corpo: unknown;
}

let chamadas: Chamada[];

function responder(status: number, corpo?: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      chamadas.push({
        url,
        metodo: String(init.method),
        headers: init.headers as Record<string, string>,
        corpo: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
      });
      return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
}

const DA_API = {
  id: "inv-1",
  classe: "acao",
  codigo: "ABCD3",
  nome: null,
  subtipo: null,
  emissor: null,
  indexador: null,
  taxa: null,
  vencimento: null,
  lancamentos: [{ id: "l-1", tipo: "compra", data: "2026-03-10", quantidade: 10, preco: 32.15, valor: null, custos: 4.9 }],
  cotacoes: [{ data: "2026-11-20", valor: 35.2 }],
  criadoEm: "2026-03-10T12:00:00.000Z",
  atualizadoEm: "2026-11-20T12:00:00.000Z",
};

const NO_DOMINIO = {
  id: "inv-1",
  classe: "acao",
  codigo: "ABCD3",
  lancamentos: [{ id: "l-1", tipo: "compra", data: "2026-03-10", quantidade: 10, preco: 32.15, custos: 4.9 }],
  cotacoes: [{ data: "2026-11-20", valor: 35.2 }],
};

beforeEach(() => {
  chamadas = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listar", () => {
  it("GET /investimentos com a sessão; null da API vira ausente", async () => {
    responder(200, { items: [DA_API] });
    expect(await listarInvestimentos("tok")).toEqual([NO_DOMINIO]);
    expect(chamadas[0]).toMatchObject({ url: `${API_URL}/investimentos`, metodo: "GET" });
    expect(chamadas[0]!.headers.Authorization).toBe("Bearer tok");
  });

  it("resposta fora do formato é erro, nunca uma carteira pela metade", async () => {
    responder(200, { items: [{ ...DA_API, classe: "imovel" }] });
    await expect(listarInvestimentos("tok")).rejects.toBeInstanceOf(ApiError);
  });

  it("401 chega como ApiError com status, pra tela tirar a sessão", async () => {
    responder(401, { error: { code: "NAO_AUTENTICADO", message: "Sua sessão expirou." } });
    await expect(listarInvestimentos("tok")).rejects.toMatchObject({ status: 401, code: "NAO_AUTENTICADO" });
  });
});

describe("mudanças", () => {
  it("POST /investimentos com a primeira operação; o ausente não sai do navegador", async () => {
    responder(201, DA_API);
    await criarInvestimento("tok", {
      classe: "acao",
      codigo: "ABCD3",
      nome: undefined,
      lancamento: { tipo: "compra", data: "2026-03-10", quantidade: 10, preco: 32.15, custos: undefined },
    });
    expect(chamadas[0]).toMatchObject({ url: `${API_URL}/investimentos`, metodo: "POST" });
    expect(chamadas[0]!.corpo).toEqual({
      classe: "acao",
      codigo: "ABCD3",
      lancamento: { tipo: "compra", data: "2026-03-10", quantidade: 10, preco: 32.15 },
    });
  });

  it("PATCH manda null pra limpar", async () => {
    responder(200, DA_API);
    await alterarInvestimento("tok", "inv-1", { nome: null, codigo: "ABCD4" });
    expect(chamadas[0]).toMatchObject({ url: `${API_URL}/investimentos/inv-1`, metodo: "PATCH", corpo: { nome: null, codigo: "ABCD4" } });
  });

  it("operações: POST, PUT e DELETE no caminho da operação, e voltam com o investimento inteiro", async () => {
    responder(201, DA_API);
    expect(await registrarLancamento("tok", "inv-1", { tipo: "provento", data: "2026-04-10", valor: 3.2 })).toEqual(NO_DOMINIO);
    responder(200, DA_API);
    await substituirLancamento("tok", "inv-1", "l-1", { tipo: "compra", data: "2026-03-10", quantidade: 5, preco: 30 });
    responder(200, DA_API);
    await removerLancamento("tok", "inv-1", "l-1");
    expect(chamadas.map((c) => `${c.metodo} ${c.url.replace(API_URL, "")}`)).toEqual([
      "POST /investimentos/inv-1/lancamentos",
      "PUT /investimentos/inv-1/lancamentos/l-1",
      "DELETE /investimentos/inv-1/lancamentos/l-1",
    ]);
    expect(chamadas[0]!.corpo).toEqual({ tipo: "provento", data: "2026-04-10", valor: 3.2 });
  });

  it("cotação vai na data do caminho; data fora do formato nem sai", async () => {
    responder(200, DA_API);
    await definirCotacao("tok", "inv-1", { data: "2026-11-26", valor: 36.5 });
    expect(chamadas[0]).toMatchObject({ url: `${API_URL}/investimentos/inv-1/cotacoes/2026-11-26`, metodo: "PUT", corpo: { valor: 36.5 } });
    await expect(removerCotacao("tok", "inv-1", "26/11/2026")).rejects.toMatchObject({ status: 400 });
    expect(chamadas).toHaveLength(1);
  });

  it("DELETE /investimentos/:id (204)", async () => {
    responder(204);
    await excluirInvestimento("tok", "inv 1");
    expect(chamadas[0]).toMatchObject({ url: `${API_URL}/investimentos/inv%201`, metodo: "DELETE" });
  });

  it("422 da venda maior que a posição chega com a frase e o campo", async () => {
    const erro = {
      error: {
        code: "REGRA_DE_NEGOCIO",
        message: "Em 10/03/2025 você tinha 10 e a venda é de 15.",
        details: { quantidade: "Em 10/03/2025 você tinha 10 e a venda é de 15." },
      },
    };
    responder(422, erro);
    await expect(
      registrarLancamento("tok", "inv-1", { tipo: "venda", data: "2025-03-10", quantidade: 15, preco: 30 }),
    ).rejects.toMatchObject({ status: 422, code: "REGRA_DE_NEGOCIO", details: { quantidade: erro.error.details.quantidade } });
  });
});
