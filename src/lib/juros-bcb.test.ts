import { describe, expect, it } from "vitest";
import { criarBuscaDeJuros, GUARDAR_JUROS_POR_SEGUNDOS, pontoMaisNovo, urlDaSerie } from "./juros-bcb";

type Pedido = { url: string; init?: RequestInit };

/** um Banco Central de mentira: cada série responde o que o teste mandar */
function bancoCentral(respostas: Record<string, () => Response | Promise<Response>>) {
  const pedidos: Pedido[] = [];
  const fetch = async (url: string, init?: RequestInit) => {
    pedidos.push({ url, init });
    const serie = /bcdata\.sgs\.(\d+)\//.exec(url)?.[1] ?? "";
    const responder = respostas[serie];
    if (!responder) throw new Error(`série inesperada: ${url}`);
    return responder();
  };
  return { fetch, pedidos };
}

const json = (corpo: unknown, status = 200) => () => Response.json(corpo, { status });

describe("pontoMaisNovo", () => {
  it("lê o valor em % e a data do Banco Central", () => {
    expect(pontoMaisNovo([{ data: "09/12/2026", valor: "13.65" }])).toEqual({ valor: 13.65, em: "2026-12-09" });
  });

  it("fica com o mais novo, aceita negativo e pula o que vem fora do formato", () => {
    expect(
      pontoMaisNovo([
        { data: "01/10/2026", valor: "4.63" },
        { data: "01/11/2026", valor: "-0.32" },
        { data: "31/02/2026", valor: "9" },
        { data: "01/12/2026", valor: "abc" },
        null,
      ]),
    ).toEqual({ valor: -0.32, em: "2026-11-01" });
  });

  it("lista vazia ou que não é lista não dá ponto", () => {
    expect(pontoMaisNovo([])).toBeNull();
    expect(pontoMaisNovo({ erro: "x" })).toBeNull();
  });
});

describe("criarBuscaDeJuros", () => {
  it("pede o último CDI (4389) e o último IPCA de 12 meses (13522), guardando um dia", async () => {
    const bc = bancoCentral({
      "4389": json([{ data: "09/12/2026", valor: "13.65" }]),
      "13522": json([{ data: "01/10/2026", valor: "4.63" }]),
    });
    const juros = await criarBuscaDeJuros({ fetch: bc.fetch })();

    expect(juros).toEqual({
      cdi: { valor: 13.65, em: "2026-12-09" },
      ipca: { valor: 4.63, em: "2026-10-01" },
    });
    expect(bc.pedidos.map((p) => p.url).sort()).toEqual([urlDaSerie("ipca"), urlDaSerie("cdi")].sort());
    expect(urlDaSerie("cdi")).toBe("https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json");
    for (const p of bc.pedidos) {
      expect((p.init as { next?: { revalidate?: number } }).next?.revalidate).toBe(GUARDAR_JUROS_POR_SEGUNDOS);
    }
  });

  it("cada série falta sozinha: fora do ar, status de erro ou corpo estranho", async () => {
    const semIpca = bancoCentral({
      "4389": json([{ data: "09/12/2026", valor: "13.65" }]),
      "13522": () => {
        throw new TypeError("fetch failed");
      },
    });
    expect(await criarBuscaDeJuros({ fetch: semIpca.fetch })()).toEqual({
      cdi: { valor: 13.65, em: "2026-12-09" },
      ipca: null,
    });

    const semCdi = bancoCentral({
      "4389": json({ erro: "fora" }, 500),
      "13522": () => new Response("<html>manutenção</html>", { status: 200 }),
    });
    expect(await criarBuscaDeJuros({ fetch: semCdi.fetch })()).toEqual({ cdi: null, ipca: null });
  });

  it("CDI zero ou negativo não serve de régua", async () => {
    const bc = bancoCentral({
      "4389": json([{ data: "09/12/2026", valor: "0" }]),
      "13522": json([{ data: "01/10/2026", valor: "4.63" }]),
    });
    expect((await criarBuscaDeJuros({ fetch: bc.fetch })()).cdi).toBeNull();
  });
});
