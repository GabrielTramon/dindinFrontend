import { describe, expect, it } from "vitest";
import {
  baixarListaDeAcoes,
  buscarNaLista,
  classeDoCodigo,
  GUARDAR_LISTA_POR_SEGUNDOS,
  indexarLista,
  listaDaBrapi,
  LISTA_URL,
  nomeLegivel,
  normalizar,
  pedirListaDeAcoes,
} from "./acoes-b3";

// empresas de mentira, no jeito que a CVM escreve os nomes
const BRUTA = [
  { stock: "ABCD3", name: "BCO ABCD S.A." },
  { stock: "ABCD4", name: "BCO ABCD S.A." },
  { stock: "ABCD4F", name: "BCO ABCD S.A." },
  { stock: "EFGH3", name: "BCO EXEMPLO DO ABCD S.A." },
  { stock: "IJKL11", name: "CIA ENERGETICA DO SUL - IJKL" },
  { stock: "IJKL12", name: "CIA ENERGETICA DO SUL - IJKL" },
  { stock: "MNOP3", name: "MÁQUINAS ÚTEIS (BRASIL) SA" },
  { stock: "QRST3", name: "WEG TESTE PARTICIPAÇÕES S.A.-QRST" },
  // apelido que não está no nome (raiz MGLU)
  { stock: "MGLU3", name: "LOJA EXEMPLO S.A." },
  { stock: "XY", name: "SEM CÓDIGO" },
  { stock: 5, name: "QUEBRADO" },
];

describe("nomeLegivel", () => {
  it("abre a abreviação, acerta o S.A. e deixa as siglas conhecidas em maiúsculas", () => {
    expect(nomeLegivel("BCO ABCD S.A.")).toBe("Banco Abcd S.A.");
    expect(nomeLegivel("CIA ENERGETICA DO SUL - IJKL")).toBe("Cia Energetica do Sul - Ijkl");
    expect(nomeLegivel("MÁQUINAS ÚTEIS (BRASIL) SA")).toBe("Máquinas Úteis (Brasil) S.A.");
    expect(nomeLegivel("WEG TESTE PARTICIPAÇÕES S.A.-QRST")).toBe("WEG Teste Participações S.A.-Qrst");
    expect(nomeLegivel("B3 S.A.  -  BRASIL")).toBe("B3 S.A. - Brasil");
  });
});

describe("listaDaBrapi", () => {
  it("só ações e units, sem fracionário, direito ou código quebrado, em ordem de código", () => {
    expect(listaDaBrapi(BRUTA).map((a) => a.codigo)).toEqual(["ABCD3", "ABCD4", "EFGH3", "IJKL11", "MGLU3", "MNOP3", "QRST3"]);
    expect(listaDaBrapi(BRUTA)[0]).toEqual({ codigo: "ABCD3", nome: "Banco Abcd S.A." });
  });

  it("código repetido vale uma vez; sem nome, o nome é o código", () => {
    expect(listaDaBrapi([{ stock: "ABCD3", name: "" }, { stock: "ABCD3", name: "  " }])).toEqual([{ codigo: "ABCD3", nome: "ABCD3" }]);
  });
});

describe("buscarNaLista", () => {
  const lista = indexarLista(listaDaBrapi(BRUTA));
  const codigos = (texto: string) => buscarNaLista(lista, texto).map((a) => a.codigo);

  it("acha pelo nome do jeito que se fala, sem acento e sem 'do'", () => {
    expect(codigos("banco abcd")).toEqual(["ABCD3", "ABCD4", "EFGH3"]);
    expect(codigos("Máquinas úteis")).toEqual(["MNOP3"]);
    expect(codigos("maquinas brasil")).toEqual(["MNOP3"]);
    expect(codigos("companhia energetica")).toEqual(["IJKL11"]);
  });

  it("o nome que começa com as palavras na ordem vem antes do que só tem as palavras", () => {
    // "Banco ABCD" começa com "banco abcd"; "Banco Exemplo do ABCD" só tem as duas
    expect(codigos("banco do abcd")).toEqual(["ABCD3", "ABCD4", "EFGH3"]);
    expect(codigos("abcd")).toEqual(["ABCD3", "ABCD4", "EFGH3"]);
  });

  it("pelo código: o exato primeiro, depois os que começam assim", () => {
    expect(codigos("abcd4")).toEqual(["ABCD4"]);
    expect(codigos("ABCD")).toEqual(["ABCD3", "ABCD4", "EFGH3"]);
    expect(codigos("ijkl")).toEqual(["IJKL11"]);
  });

  it("apelido que não está no nome", () => {
    expect(codigos("magalu")).toEqual(["MGLU3"]);
  });

  it("nada antes de 2 letras, e no máximo o pedido", () => {
    expect(codigos("")).toEqual([]);
    expect(codigos("a")).toEqual([]);
    expect(codigos("do")).toEqual([]);
    expect(buscarNaLista(lista, "s.a", 2)).toHaveLength(2);
  });
});

describe("classeDoCodigo e normalizar", () => {
  it("a classe pelo final", () => {
    expect([classeDoCodigo("ABCD3"), classeDoCodigo("ABCD4"), classeDoCodigo("ABCD11"), classeDoCodigo("ABCD")]).toEqual([
      "ON",
      "PN",
      "Unit",
      null,
    ]);
  });

  it("sem acento, sem apóstrofo, minúsculo", () => {
    expect(normalizar("  Rede D'Or São Luiz ")).toBe("rede dor sao luiz");
  });
});

describe("baixarListaDeAcoes e pedirListaDeAcoes", () => {
  it("baixa a lista com o token e guarda um dia no cache do Next", async () => {
    const pedidos: { url: string; init?: RequestInit }[] = [];
    const fetch = async (url: string, init?: RequestInit) => {
      pedidos.push({ url, init });
      return new Response(JSON.stringify({ stocks: BRUTA }), { status: 200 });
    };
    const lista = await baixarListaDeAcoes({ token: "segredo", fetch });
    expect(lista?.map((a) => a.codigo)).toContain("ABCD3");
    expect(pedidos[0].url).toBe(LISTA_URL);
    expect(pedidos[0].init?.headers).toMatchObject({ Authorization: "Bearer segredo" });
    expect(pedidos[0].init?.next).toEqual({ revalidate: GUARDAR_LISTA_POR_SEGUNDOS });
  });

  it("brapi fora do ar, resposta estranha ou lista vazia: null", async () => {
    const com = (status: number, corpo: unknown) => async () => new Response(JSON.stringify(corpo), { status });
    expect(await baixarListaDeAcoes({ fetch: com(500, {}) })).toBeNull();
    expect(await baixarListaDeAcoes({ fetch: com(200, { stocks: "x" }) })).toBeNull();
    expect(await baixarListaDeAcoes({ fetch: com(200, { stocks: [] }) })).toBeNull();
    const caiu = async () => {
      throw new TypeError("fetch failed");
    };
    expect(await baixarListaDeAcoes({ fetch: caiu })).toBeNull();
  });

  it("o navegador pega a lista da rota e descarta item quebrado", async () => {
    const fetch = async (url: string) => {
      expect(url).toBe("/api/acoes");
      return new Response(JSON.stringify([{ codigo: "ABCD3", nome: "Banco ABCD S.A." }, { codigo: 1 }]), { status: 200 });
    };
    expect(await pedirListaDeAcoes({ fetch })).toEqual([{ codigo: "ABCD3", nome: "Banco ABCD S.A." }]);
    expect(await pedirListaDeAcoes({ fetch: async () => new Response("{}", { status: 503 }) })).toBeNull();
  });
});
