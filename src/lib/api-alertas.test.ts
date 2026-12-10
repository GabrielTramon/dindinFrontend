import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API_URL, ApiError } from "./api";
import { ehAlertaNaoLiberado, excluirAlerta, obterAlerta, salvarAlerta, type EscolhaDoAlerta } from "./api-alertas";

/*
  O contrato com o módulo `alertas` do dindinBackend: caminho, método e corpo
  de cada rota, e resposta fora do formato vira erro (nunca uma tela pela
  metade). O fetch é um dublê: nada sai pra rede.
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

const ESCOLHA: EscolhaDoAlerta = { notaMinima: 70, notaMaxima: 95, objetivo: "valorizacao", periodo: "3m", ativo: true };

const VISAO = {
  alerta: { ...ESCOLHA, salvo: true },
  varredura: {
    data: "2026-12-10",
    cdi: 14.9,
    ipca: 4.46,
    comNota: 161,
    naFaixa: [
      { codigo: "WEGE3", nome: "WEG S.A.", nota: 82, veredito: "boa", preco: 40.1 },
      { codigo: "ITSA4", nome: null, nota: 71, veredito: "boa", preco: 10.5 },
    ],
  },
};

beforeEach(() => {
  chamadas = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("obterAlerta", () => {
  it("GET /alertas/acoes com a sessão; devolve a escolha e a varredura", async () => {
    responder(200, VISAO);
    expect(await obterAlerta("tok")).toEqual(VISAO);
    expect(chamadas).toEqual([
      { url: `${API_URL}/alertas/acoes`, metodo: "GET", headers: expect.objectContaining({ Authorization: "Bearer tok" }), corpo: undefined },
    ]);
  });

  it("sem varredura ainda: varredura null", async () => {
    responder(200, { alerta: { ...ESCOLHA, salvo: false }, varredura: null });
    expect((await obterAlerta("tok")).varredura).toBeNull();
  });

  it.each([
    ["nota fora de 0–100", { ...VISAO, alerta: { ...VISAO.alerta, notaMaxima: 101 } }],
    ["período desconhecido", { ...VISAO, alerta: { ...VISAO.alerta, periodo: "5a" } }],
    ["ação sem nota", { ...VISAO, varredura: { ...VISAO.varredura, naFaixa: [{ codigo: "X", nome: null, veredito: "boa", preco: 1 }] } }],
    ["data fora do formato", { ...VISAO, varredura: { ...VISAO.varredura, data: "10/12/2026" } }],
  ])("resposta com %s vira erro", async (_caso, corpo) => {
    responder(200, corpo);
    await expect(obterAlerta("tok")).rejects.toBeInstanceOf(ApiError);
  });

  it("403 PROIBIDO: conta fora da lista (ehAlertaNaoLiberado); 401 não é isso", async () => {
    responder(403, { error: { code: "PROIBIDO", message: "O alerta de ações ainda não está liberado pra sua conta." } });
    const erro = await obterAlerta("tok").catch((e: unknown) => e);
    expect(ehAlertaNaoLiberado(erro)).toBe(true);

    responder(401, { error: { code: "NAO_AUTENTICADO", message: "Sessão expirada." } });
    expect(ehAlertaNaoLiberado(await obterAlerta("tok").catch((e: unknown) => e))).toBe(false);
  });
});

describe("salvarAlerta", () => {
  it("PUT com só os cinco campos da escolha", async () => {
    responder(200, VISAO);
    await salvarAlerta("tok", { ...ESCOLHA, salvo: true } as EscolhaDoAlerta);
    expect(chamadas[0]).toMatchObject({ url: `${API_URL}/alertas/acoes`, metodo: "PUT", corpo: ESCOLHA });
  });

  it("400 traz a mensagem de cada campo", async () => {
    responder(400, {
      error: {
        code: "VALIDACAO",
        message: "Confira os campos.",
        details: { notaMaxima: "A nota máxima precisa ser igual ou maior que a mínima." },
      },
    });
    const erro = (await salvarAlerta("tok", ESCOLHA).catch((e: unknown) => e)) as ApiError;
    expect(erro.details).toEqual({ notaMaxima: "A nota máxima precisa ser igual ou maior que a mínima." });
  });
});

describe("excluirAlerta", () => {
  it("DELETE /alertas/acoes (204)", async () => {
    responder(204);
    await excluirAlerta("tok");
    expect(chamadas[0]).toMatchObject({ url: `${API_URL}/alertas/acoes`, metodo: "DELETE" });
  });
});
