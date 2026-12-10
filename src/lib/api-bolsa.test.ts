import { describe, expect, it } from "vitest";
import { API_URL } from "./api";
import { lerNotasDaBolsa, pedirNotasDaBolsa } from "./api-bolsa";

const CORPO = {
  data: "2026-12-10",
  cdi: 14.9,
  ipca: 4.5,
  acoes: [
    { codigo: "ABCD3", nome: "Abcd", nota: 82, dy: 4 },
    { codigo: "EFGH4", nome: null, nota: 71, dy: null },
  ],
};

function rota(status: number, corpo: unknown) {
  const urls: string[] = [];
  const fetch = async (url: string) => {
    urls.push(url);
    return new Response(JSON.stringify(corpo), { status });
  };
  return { fetch, urls };
}

describe("pedirNotasDaBolsa", () => {
  it("pede o foco e o período na query e devolve a lista", async () => {
    const { fetch, urls } = rota(200, CORPO);
    expect(await pedirNotasDaBolsa("valorizacao", "3m", { fetch })).toEqual({ tipo: "ok", notas: CORPO });
    expect(urls).toEqual([`${API_URL}/bolsa/notas?objetivo=valorizacao&periodo=3m`]);
  });

  it("erro da API, rede caída ou corpo estranho viram fora do ar; cancelado não", async () => {
    expect(await pedirNotasDaBolsa("dividendos", "1a", rota(500, {}))).toEqual({ tipo: "fora-do-ar" });
    expect(await pedirNotasDaBolsa("dividendos", "1a", rota(200, { acoes: "x" }))).toEqual({ tipo: "fora-do-ar" });
    const caiu = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await pedirNotasDaBolsa("dividendos", "1a", { fetch: caiu })).toEqual({ tipo: "fora-do-ar" });

    const controle = new AbortController();
    const cancelado = async () => {
      controle.abort();
      throw new DOMException("cancelado", "AbortError");
    };
    expect(await pedirNotasDaBolsa("dividendos", "1a", { fetch: cancelado, signal: controle.signal })).toEqual({
      tipo: "cancelado",
    });
  });
});

describe("lerNotasDaBolsa", () => {
  it("sem varredura ainda: data null e lista vazia valem", () => {
    expect(lerNotasDaBolsa({ data: null, cdi: null, ipca: null, acoes: [] })).toEqual({ data: null, cdi: null, ipca: null, acoes: [] });
  });

  it("nota que não é número, ou campo faltando, recusa a lista inteira", () => {
    expect(lerNotasDaBolsa({ ...CORPO, acoes: [{ codigo: "ABCD3", nome: "Abcd", nota: "82", dy: 4 }] })).toBeNull();
    expect(lerNotasDaBolsa({ ...CORPO, cdi: "14,9" })).toBeNull();
    expect(lerNotasDaBolsa(null)).toBeNull();
  });
});
