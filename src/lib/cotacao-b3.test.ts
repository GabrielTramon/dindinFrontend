import { describe, expect, it } from "vitest";
import {
  BRAPI_URL,
  criarBuscaDeCotacao,
  dadosDaBrapi,
  FORMAS_DO_PEDIDO,
  GUARDAR_POR_SEGUNDOS,
  pedirCotacao,
  type AcaoDaBrapi,
} from "./cotacao-b3";

/*
  A tradução da resposta (dadosDaBrapi, historicoDoLucro, normalizarCodigo) é
  testada em src/domain/dados-da-acao.test.ts; aqui, o pedido.
*/

// códigos de mentira, como em todo exemplo do site
const AGORA = new Date(Date.UTC(2026, 11, 10, 15, 0, 0));
const DIA_S = 86_400;

/** uma vela por dia, de `dias` atrás até hoje; o fechamento sobe 0,10 por dia a partir de 30 */
function velas(dias: number) {
  const hoje = AGORA.getTime() / 1000;
  return Array.from({ length: dias + 1 }, (_, i) => {
    const atras = dias - i;
    const close = 30 + (92 - atras) * 0.1;
    return { date: hoje - atras * DIA_S, open: close, high: close + 0.5, low: close - 0.5, close, adjustedClose: close };
  });
}

function acao(extra: Partial<AcaoDaBrapi> = {}): AcaoDaBrapi {
  return {
    symbol: "ABCD3",
    longName: "Empresa Abcd SA",
    shortName: "ABCD3",
    regularMarketPrice: 40,
    regularMarketTime: "2026-12-10T14:00:30.000Z",
    fiftyTwoWeekLow: 25,
    fiftyTwoWeekHigh: 45,
    priceEarnings: 8.04,
    earningsPerShare: 4.97,
    historicalDataPrice: velas(92),
    summaryProfile: { industry: "Petróleo e Gás Integrado" },
    defaultKeyStatistics: { trailingPE: 8.1, dividendYield: 0.0812, "52WeekChange": 0.2 },
    financialData: { returnOnEquity: 0.27822, totalDebt: 300, totalCash: 50, ebitda: 100 },
    ...extra,
  };
}
describe("criarBuscaDeCotacao", () => {
  type Pedido = { url: string; init?: RequestInit };

  /** dublê do fetch: responde em ordem a lista de status (200 leva a ação) */
  function duble(statuses: number[], corpo: unknown = { results: [acao()] }) {
    const pedidos: Pedido[] = [];
    let i = 0;
    const fetch = async (url: string, init?: RequestInit) => {
      pedidos.push({ url, init });
      const status = statuses[Math.min(i++, statuses.length - 1)];
      return new Response(JSON.stringify(status === 200 ? corpo : { error: true }), { status });
    };
    return { fetch, pedidos };
  }

  it("pede tudo de uma vez, com o token, e guarda a resposta no cache do Next", async () => {
    const { fetch, pedidos } = duble([200]);
    const buscar = criarBuscaDeCotacao({ fetch, agora: () => AGORA });
    const resultado = await buscar("ABCD3", { token: "segredo" });

    expect(resultado.tipo).toBe("achou");
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].url).toBe(`${BRAPI_URL}/ABCD3?${FORMAS_DO_PEDIDO[0]}`);
    expect(pedidos[0].init?.headers).toMatchObject({ Authorization: "Bearer segredo" });
    expect(pedidos[0].init?.next).toEqual({ revalidate: GUARDAR_POR_SEGUNDOS });
  });

  it("sem token, não manda o cabeçalho", async () => {
    const { fetch, pedidos } = duble([200]);
    await criarBuscaDeCotacao({ fetch })("ABCD3");
    expect(pedidos[0].init?.headers).not.toHaveProperty("Authorization");
  });

  it("o plano recusou (403): tenta a forma seguinte e lembra dela no próximo pedido", async () => {
    const { fetch, pedidos } = duble([403, 200]);
    const buscar = criarBuscaDeCotacao({ fetch });
    expect((await buscar("ABCD3")).tipo).toBe("achou");
    expect(pedidos.map((p) => p.url)).toEqual([
      `${BRAPI_URL}/ABCD3?${FORMAS_DO_PEDIDO[0]}`,
      `${BRAPI_URL}/ABCD3?${FORMAS_DO_PEDIDO[1]}`,
    ]);

    await buscar("EFGH3");
    expect(pedidos[2].url).toBe(`${BRAPI_URL}/EFGH3?${FORMAS_DO_PEDIDO[1]}`);
  });

  it("a forma mais simples é a cotação sem parâmetro; o plano recusando todas, fica fora do ar", async () => {
    const { fetch, pedidos } = duble([403]);
    expect(await criarBuscaDeCotacao({ fetch })("ABCD3")).toEqual({ tipo: "fora-do-ar", motivo: "plano" });
    expect(pedidos).toHaveLength(FORMAS_DO_PEDIDO.length);
    expect(pedidos.at(-1)?.url).toBe(`${BRAPI_URL}/ABCD3`);
  });

  it("traduz os erros da brapi", async () => {
    const casos: [number, unknown][] = [
      [404, { tipo: "nao-achou" }],
      [400, { tipo: "nao-achou" }],
      [401, { tipo: "fora-do-ar", motivo: "sem-token" }],
      [429, { tipo: "fora-do-ar", motivo: "limite" }],
      [500, { tipo: "fora-do-ar", motivo: "falha" }],
    ];
    for (const [status, esperado] of casos) {
      const { fetch } = duble([status]);
      expect(await criarBuscaDeCotacao({ fetch })("ABCD3"), String(status)).toEqual(esperado);
    }
  });

  it("rede caiu ou resposta sem ação", async () => {
    const caiu = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await criarBuscaDeCotacao({ fetch: caiu })("ABCD3")).toEqual({ tipo: "fora-do-ar", motivo: "falha" });

    const { fetch } = duble([200], { results: [] });
    expect(await criarBuscaDeCotacao({ fetch })("ABCD3")).toEqual({ tipo: "nao-achou" });
  });
});

describe("pedirCotacao (o navegador pedindo à rota do site)", () => {
  const dados = dadosDaBrapi(acao(), "ABCD3", AGORA);

  function rota(status: number, corpo: unknown) {
    const urls: string[] = [];
    const fetch = async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(corpo), { status });
    };
    return { fetch, urls };
  }

  it("200 traz os dados; o código vai na URL da rota", async () => {
    const { fetch, urls } = rota(200, dados);
    expect(await pedirCotacao("ABCD3", { fetch })).toEqual({ tipo: "achou", dados });
    expect(urls).toEqual(["/api/cotacoes/ABCD3"]);
  });

  it("traduz os erros da rota", async () => {
    expect(await pedirCotacao("ABCD3", rota(400, { erro: "codigo-invalido" }))).toEqual({ tipo: "invalido" });
    expect(await pedirCotacao("ABCD3", rota(404, { erro: "nao-achou" }))).toEqual({ tipo: "nao-achou" });
    expect(await pedirCotacao("ABCD3", rota(503, { erro: "fora-do-ar" }))).toEqual({ tipo: "fora-do-ar" });
    // 200 com corpo estranho não vira número na tela
    expect(await pedirCotacao("ABCD3", rota(200, { preco: "40" }))).toEqual({ tipo: "fora-do-ar" });
  });

  it("pedido cancelado (outra busca começou) não vira erro na tela", async () => {
    const controle = new AbortController();
    const fetch = async () => {
      controle.abort();
      throw new DOMException("cancelado", "AbortError");
    };
    expect(await pedirCotacao("ABCD3", { fetch, signal: controle.signal })).toEqual({ tipo: "cancelado" });
    const caiu = async () => {
      throw new TypeError("Failed to fetch");
    };
    expect(await pedirCotacao("ABCD3", { fetch: caiu })).toEqual({ tipo: "fora-do-ar" });
  });
});
