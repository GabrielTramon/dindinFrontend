import { describe, expect, it } from "vitest";
import {
  BRAPI_URL,
  criarBuscaDeCotacao,
  dadosDaBrapi,
  FORMAS_DO_PEDIDO,
  GUARDAR_POR_SEGUNDOS,
  normalizarCodigo,
  pedirCotacao,
  type AcaoDaBrapi,
} from "./cotacao-b3";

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

describe("normalizarCodigo", () => {
  it("aceita o código como a corretora mostra, em qualquer caixa", () => {
    expect(normalizarCodigo(" abcd3 ")).toBe("ABCD3");
    expect(normalizarCodigo("ABCD11")).toBe("ABCD11");
    expect(normalizarCodigo("A1BC34")).toBe("A1BC34");
  });

  it("tira o .SA e o F do fracionário", () => {
    expect(normalizarCodigo("abcd3.sa")).toBe("ABCD3");
    expect(normalizarCodigo("ABCD3F")).toBe("ABCD3");
  });

  it("recusa o que não é código da B3", () => {
    for (const texto of ["", "ABC3", "1BCD3", "ABCD", "ABCD123", "AB-CD3", "WXYZ", "ABCD3FF"]) {
      expect(normalizarCodigo(texto), texto).toBeNull();
    }
  });
});

describe("dadosDaBrapi", () => {
  it("traduz a resposta completa pros números da calculadora", () => {
    expect(dadosDaBrapi(acao(), "ABCD3", AGORA)).toEqual({
      codigo: "ABCD3",
      nome: "Empresa Abcd SA",
      preco: 40,
      precoEm: "2026-12-10T14:00:30.000Z",
      periodos: {
        // 30 dias: da vela de 30 dias atrás (36,20) até hoje; o preço de agora (40) passa da máxima das velas
        "30d": { minima: 35.7, maxima: 40, valorizacao: 10.5 },
        // 3 meses: 91 dias, a primeira vela fecha em 30,10
        "3m": { minima: 29.6, maxima: 40, valorizacao: 32.9 },
        // 1 ano: a faixa de 52 semanas e a variação dela
        "1a": { minima: 25, maxima: 45, valorizacao: 20 },
      },
      pl: 8,
      roe: 27.8,
      dividaEbitda: 2.5,
      dy: 8.1,
      bancoOuSeguradora: false,
    });
  });

  it("a valorização parte do fechamento ajustado (proventos pagos no período contam)", () => {
    const comProvento = velas(92).map((v) => (v.date <= AGORA.getTime() / 1000 - 10 * DIA_S ? { ...v, adjustedClose: v.close - 1 } : v));
    const dados = dadosDaBrapi(acao({ historicalDataPrice: comProvento }), "ABCD3", AGORA);
    // base de 30 dias: 36,20 ajustado pra 35,20 → 40 / 35,2 − 1 = 13,6%
    expect(dados?.periodos["30d"]?.valorizacao).toBe(13.6);
    // a faixa é a do preço negociado, sem ajuste
    expect(dados?.periodos["30d"]?.minima).toBe(35.7);
  });

  it("empresa com prejuízo: a brapi não manda o P/L e a conta com o lucro por ação dá o negativo", () => {
    const dados = dadosDaBrapi(
      acao({ priceEarnings: null, earningsPerShare: -0.5, defaultKeyStatistics: { trailingPE: null } }),
      "ABCD3",
      AGORA,
    );
    expect(dados?.pl).toBe(-80);
  });

  it("banco e seguradora vêm marcados pelo ramo, e a dívida fica vazia sem EBITDA", () => {
    const banco = dadosDaBrapi(
      acao({
        summaryProfile: { industry: "Bancos Diversificados" },
        financialData: { returnOnEquity: 0.2, totalDebt: null, totalCash: null, ebitda: null },
      }),
      "EFGH4",
      AGORA,
    );
    expect(banco?.bancoOuSeguradora).toBe(true);
    expect(banco?.dividaEbitda).toBeNull();
    expect(dadosDaBrapi(acao({ summaryProfile: { industry: "Seguradoras" } }), "EFGH3", AGORA)?.bancoOuSeguradora).toBe(
      true,
    );
    expect(dadosDaBrapi(acao({ summaryProfile: { industryKey: "bancos-diversificados" } }), "EFGH3", AGORA)?.bancoOuSeguradora).toBe(
      true,
    );
  });

  it("dívida: caixa maior que a dívida dá negativo; EBITDA zero ou negativo não dá conta", () => {
    expect(dadosDaBrapi(acao({ financialData: { totalDebt: 50, totalCash: 150, ebitda: 40 } }), "ABCD3", AGORA)?.dividaEbitda).toBe(
      -2.5,
    );
    expect(dadosDaBrapi(acao({ financialData: { totalDebt: 50, totalCash: 10, ebitda: -5 } }), "ABCD3", AGORA)?.dividaEbitda).toBeNull();
    // sem caixa informado, a dívida conta inteira
    expect(dadosDaBrapi(acao({ financialData: { totalDebt: 90, ebitda: 30 } }), "ABCD3", AGORA)?.dividaEbitda).toBe(3);
  });

  it("só com a cotação (plano sem histórico nem módulos): o ano vem da faixa de 52 semanas e o resto fica vazio", () => {
    const dados = dadosDaBrapi(
      acao({ historicalDataPrice: undefined, summaryProfile: undefined, defaultKeyStatistics: undefined, financialData: undefined }),
      "ABCD3",
      AGORA,
    );
    expect(dados?.periodos).toEqual({ "1a": { minima: 25, maxima: 45, valorizacao: null } });
    expect(dados).toMatchObject({ pl: 8, roe: null, dividaEbitda: null, dy: null, bancoOuSeguradora: null });
  });

  it("histórico que não cobre o período não inventa a faixa", () => {
    const dados = dadosDaBrapi(acao({ historicalDataPrice: velas(20) }), "ABCD3", AGORA);
    expect(dados?.periodos["30d"]).toBeUndefined();
    expect(dados?.periodos["3m"]).toBeUndefined();
    // com uma semana de folga (feriado, dia sem negócio), a janela vale
    expect(dadosDaBrapi(acao({ historicalDataPrice: velas(25) }), "ABCD3", AGORA)?.periodos["30d"]).toBeDefined();
  });

  it("sem preço não há o que mostrar", () => {
    expect(dadosDaBrapi(acao({ regularMarketPrice: null }), "ABCD3", AGORA)).toBeNull();
    expect(dadosDaBrapi(acao({ regularMarketPrice: 0 }), "ABCD3", AGORA)).toBeNull();
  });

  it("nome igual ao código não é nome", () => {
    expect(dadosDaBrapi(acao({ longName: null, shortName: "ABCD3" }), "ABCD3", AGORA)?.nome).toBeNull();
  });
});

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
