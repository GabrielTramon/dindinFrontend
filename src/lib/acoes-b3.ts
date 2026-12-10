/*
  A lista das ações da B3, pra achar a ação pelo NOME na calculadora de
  análise de ações ("banco do brasil" → BBAS3). A rota /api/acoes pega a
  lista na brapi uma vez por dia; o navegador baixa uma vez e filtra ali
  mesmo, a cada letra, sem gastar pedido da cota.

  Só ações e units (final 3, 4, 5, 6, 7, 8 ou 11): o fracionário (F), direito
  de subscrição e recibo ficam de fora. Os nomes vêm como a CVM escreve
  ("BCO BRASIL S.A."): a tela mostra legível ("Banco Brasil S.A.") e a busca
  entende "banco" e "cia" por extenso, e alguns apelidos que não estão no
  nome (Magalu, Sabesp…).

  Nada aparece antes de a pessoa digitar: a lista é de busca, nunca sugestão.
*/

export interface AcaoDaLista {
  codigo: string;
  nome: string;
}

const CODIGO_DE_ACAO = /^[A-Z][A-Z0-9]{3}(3|4|5|6|7|8|11)$/;

/** apelidos que não estão no nome registrado, pela raiz do código */
const APELIDOS: Record<string, string> = {
  MGLU: "magalu",
  SBSP: "sabesp",
  TAEE: "taesa",
  VIVT: "vivo",
};

const ABREVIACOES: Record<string, string> = { BCO: "Banco", CIA: "Cia" };
const MINUSCULAS = new Set(["DE", "DO", "DA", "DOS", "DAS", "E"]);
/** siglas dos nomes da lista, que ficam em maiúsculas (o resto vira "Klabin", "Sao", "Gas") */
const SIGLAS = new Set(
  "ABC BB BMG BR BRBI BTG CEA CEG CM CPFL CSN CSU CVC EZ GPS HBR IRB ISA JHSF JSL LOG LPS LWSA MG MPM MRS MRV OSX PBG PDG RDVC SBF SLC SYN TIM TPI WEG WLM".split(" "),
);
const PALAVRAS_VAZIAS = new Set(["de", "do", "da", "dos", "das", "e"]);

/** "BCO BTG PACTUAL S.A." → "Banco BTG Pactual S.A." */
export function nomeLegivel(bruto: string): string {
  return bruto
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((palavra) => palavra.split("-").map(pedacoLegivel).join("-"))
    .join(" ");
}

function pedacoLegivel(pedaco: string): string {
  if (ABREVIACOES[pedaco]) return ABREVIACOES[pedaco];
  if (pedaco === "SA" || pedaco === "S.A" || pedaco === "S.A.") return "S.A.";
  if (MINUSCULAS.has(pedaco)) return pedaco.toLowerCase();
  const letras = pedaco.replace(/[^\p{L}\p{N}]/gu, "");
  if (SIGLAS.has(letras) || /\d/.test(letras)) return pedaco;
  // "(BRASIL)" → "(Brasil)": a maiúscula vai na primeira LETRA
  return pedaco.toLocaleLowerCase("pt-BR").replace(/\p{L}/u, (c) => c.toLocaleUpperCase("pt-BR"));
}

/** "Itaú" → "itau": sem acento, minúsculo, só letras e números */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/['’`]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** ON, PN, PNA, PNB… pelo final do código */
export function classeDoCodigo(codigo: string): string | null {
  const final = /(\d+)$/.exec(codigo)?.[1];
  const CLASSES: Record<string, string> = { "3": "ON", "4": "PN", "5": "PNA", "6": "PNB", "7": "PNC", "8": "PND", "11": "Unit" };
  return final ? (CLASSES[final] ?? null) : null;
}

/** A resposta de /api/quote/list → a lista da tela, em ordem de código, sem repetidos. */
export function listaDaBrapi(itens: readonly { stock?: unknown; name?: unknown }[]): AcaoDaLista[] {
  const porCodigo = new Map<string, AcaoDaLista>();
  for (const item of itens) {
    if (typeof item.stock !== "string" || !CODIGO_DE_ACAO.test(item.stock)) continue;
    const nome = typeof item.name === "string" && item.name.trim() ? nomeLegivel(item.name) : item.stock;
    porCodigo.set(item.stock, { codigo: item.stock, nome });
  }
  return [...porCodigo.values()].sort((a, b) => a.codigo.localeCompare(b.codigo));
}

/* ---------- a busca na lista (no navegador) ---------- */

interface Indexada extends AcaoDaLista {
  palavras: string[];
}

/** prepara a lista uma vez: as palavras de cada nome, com "banco"/"companhia" e o apelido */
export function indexarLista(lista: readonly AcaoDaLista[]): Indexada[] {
  return lista.map((acao) => {
    const texto = normalizar(`${acao.nome} ${APELIDOS[acao.codigo.slice(0, 4)] ?? ""}`).replace(/\bcia\b/g, "cia companhia");
    return { ...acao, palavras: texto.split(" ").filter((p) => p && !PALAVRAS_VAZIAS.has(p)) };
  });
}

/**
 * As ações que batem com o que a pessoa digitou, as melhores primeiro: o
 * código exato; o código que começa assim; o nome que começa com as palavras
 * na ordem ("banco brasil" → Banco Brasil S.A.); o nome que começa com a
 * primeira; o nome que tem todas, em qualquer lugar. No mesmo nível, ordem
 * alfabética (nunca por tamanho ou popularidade: a lista não escolhe ação
 * por ninguém).
 */
export function buscarNaLista(lista: readonly Indexada[], texto: string, maximo = 8): AcaoDaLista[] {
  const consulta = normalizar(texto);
  if (consulta.replace(/ /g, "").length < 2) return [];
  const codigo = consulta.replace(/ /g, "").toUpperCase();
  const termos = consulta.split(" ").filter((t) => !PALAVRAS_VAZIAS.has(t));
  if (termos.length === 0) return [];

  const achadas: { acao: Indexada; nivel: number }[] = [];
  for (const acao of lista) {
    let nivel: number | null = null;
    if (acao.codigo === codigo) nivel = 0;
    else if (acao.codigo.startsWith(codigo)) nivel = 1;
    else if (termos.every((t) => acao.palavras.some((p) => p.startsWith(t)))) {
      if (termos.every((t, i) => acao.palavras[i]?.startsWith(t))) nivel = 2;
      else nivel = acao.palavras[0]?.startsWith(termos[0]) ? 3 : 4;
    }
    if (nivel !== null) achadas.push({ acao, nivel });
  }
  return achadas
    .sort((a, b) => a.nivel - b.nivel || a.acao.nome.localeCompare(b.acao.nome, "pt-BR") || a.acao.codigo.localeCompare(b.acao.codigo))
    .slice(0, maximo)
    .map(({ acao }) => ({ codigo: acao.codigo, nome: acao.nome }));
}

/* ---------- no servidor: a lista na brapi ---------- */

export const LISTA_URL = "https://brapi.dev/api/quote/list?type=stock&limit=5000";
/** a lista muda quando entra ou sai empresa da bolsa: uma vez por dia basta */
export const GUARDAR_LISTA_POR_SEGUNDOS = 86_400;

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export async function baixarListaDeAcoes(
  opcoes: { token?: string; fetch?: Fetch } = {},
): Promise<AcaoDaLista[] | null> {
  const buscarNaRede: Fetch = opcoes.fetch ?? ((url, init) => fetch(url, init));
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;
  try {
    const resposta = await buscarNaRede(LISTA_URL, {
      headers,
      signal: AbortSignal.timeout(15_000),
      next: { revalidate: GUARDAR_LISTA_POR_SEGUNDOS },
    });
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as { stocks?: unknown };
    if (!Array.isArray(corpo.stocks)) return null;
    const lista = listaDaBrapi(corpo.stocks as { stock?: unknown; name?: unknown }[]);
    return lista.length > 0 ? lista : null;
  } catch {
    return null;
  }
}

/* ---------- no navegador: a lista na rota do site ---------- */

/** GET /api/acoes; null se não veio (a busca pelo código continua valendo) */
export async function pedirListaDeAcoes(opcoes: { fetch?: Fetch } = {}): Promise<AcaoDaLista[] | null> {
  const buscarNaRede: Fetch = opcoes.fetch ?? ((url, init) => fetch(url, init));
  try {
    const resposta = await buscarNaRede("/api/acoes", { headers: { Accept: "application/json" } });
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as unknown;
    if (!Array.isArray(corpo)) return null;
    return corpo.filter(
      (a): a is AcaoDaLista => typeof a?.codigo === "string" && typeof a?.nome === "string",
    );
  } catch {
    return null;
  }
}
