import type { Objetivo, PeriodoDoPreco, Veredito } from "@/domain/analise-acao";
import { ApiError, chamar, ehObjeto, lerJson } from "./api";

/*
  Cliente do alerta de ações (dindinBackend, módulo `alertas`): a faixa de
  nota que a pessoa escolhe e, todo dia útil depois do fechamento, um e-mail
  quando alguma ação ENTRA nela. Quem varre a bolsa e manda o e-mail é o
  servidor; daqui só sai a escolha.

  Todas as rotas exigem sessão (401 = sessão vencida: quem chama tira a
  sessão). Por enquanto o alerta é só pra contas liberadas no servidor: as
  outras recebem 403 PROIBIDO (ehAlertaNaoLiberado), e a tela não aparece.
*/

/* ---------- formatos ---------- */

export interface EscolhaDoAlerta {
  /** de 0 a 100, sem casas */
  notaMinima: number;
  notaMaxima: number;
  objetivo: Objetivo;
  periodo: PeriodoDoPreco;
  /** desligado: guarda a escolha e não manda e-mail */
  ativo: boolean;
}

export interface AlertaApi extends EscolhaDoAlerta {
  /** false = ainda não salvo: a API devolve o padrão (65 a 100, dividendos, 1 ano) */
  salvo: boolean;
}

/** uma ação na faixa, pela nota da última varredura */
export interface AcaoNaFaixaApi {
  codigo: string;
  nome: string | null;
  nota: number;
  veredito: Veredito;
  preco: number;
}

/** a última varredura da bolsa, olhada com a escolha da pessoa */
export interface VarreduraApi {
  /** o pregão ("AAAA-MM-DD") */
  data: string;
  /** CDI e IPCA de 12 meses usados na régua, em % ao ano; null quando o Banco Central não respondeu */
  cdi: number | null;
  ipca: number | null;
  /** quantas ações tiveram nota */
  comNota: number;
  /** da maior nota pra menor */
  naFaixa: AcaoNaFaixaApi[];
}

/** GET e PUT /alertas/acoes */
export interface VisaoDoAlertaApi {
  alerta: AlertaApi;
  /** null antes da primeira varredura */
  varredura: VarreduraApi | null;
}

const OBJETIVOS: readonly Objetivo[] = ["dividendos", "valorizacao"];
const PERIODOS: readonly PeriodoDoPreco[] = ["30d", "3m", "1a"];
const VEREDITOS: readonly Veredito[] = ["evitar", "aguardar", "boa"];
const RE_DATA = /^\d{4}-\d{2}-\d{2}$/;

const ehNota = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100;
const ehNumeroOuNulo = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v));

function ehAlerta(v: unknown): v is AlertaApi {
  return (
    ehObjeto(v) &&
    ehNota(v.notaMinima) &&
    ehNota(v.notaMaxima) &&
    (OBJETIVOS as readonly unknown[]).includes(v.objetivo) &&
    (PERIODOS as readonly unknown[]).includes(v.periodo) &&
    typeof v.ativo === "boolean" &&
    typeof v.salvo === "boolean"
  );
}

function ehAcaoNaFaixa(v: unknown): v is AcaoNaFaixaApi {
  return (
    ehObjeto(v) &&
    typeof v.codigo === "string" &&
    (v.nome === null || typeof v.nome === "string") &&
    ehNota(v.nota) &&
    (VEREDITOS as readonly unknown[]).includes(v.veredito) &&
    typeof v.preco === "number" &&
    Number.isFinite(v.preco)
  );
}

function ehVarredura(v: unknown): v is VarreduraApi {
  return (
    ehObjeto(v) &&
    typeof v.data === "string" &&
    RE_DATA.test(v.data) &&
    ehNumeroOuNulo(v.cdi) &&
    ehNumeroOuNulo(v.ipca) &&
    typeof v.comNota === "number" &&
    Array.isArray(v.naFaixa) &&
    v.naFaixa.every(ehAcaoNaFaixa)
  );
}

function ehVisao(v: unknown): v is VisaoDoAlertaApi {
  return ehObjeto(v) && ehAlerta(v.alerta) && (v.varredura === null || ehVarredura(v.varredura));
}

/* ---------- rotas ---------- */

/** GET /alertas/acoes — a escolha (ou o padrão, com salvo false) e a última varredura. */
export async function obterAlerta(token: string): Promise<VisaoDoAlertaApi> {
  const resposta = await chamar({ metodo: "GET", caminho: "/alertas/acoes", token });
  return lerJson(resposta, ehVisao);
}

/**
 * PUT /alertas/acoes — cria ou troca a escolha. 400 VALIDACAO traz a mensagem
 * de cada campo em `details` (notaMinima, notaMaxima, objetivo, periodo, ativo).
 */
export async function salvarAlerta(token: string, escolha: EscolhaDoAlerta): Promise<VisaoDoAlertaApi> {
  const corpo: EscolhaDoAlerta = {
    notaMinima: escolha.notaMinima,
    notaMaxima: escolha.notaMaxima,
    objetivo: escolha.objetivo,
    periodo: escolha.periodo,
    ativo: escolha.ativo,
  };
  const resposta = await chamar({ metodo: "PUT", caminho: "/alertas/acoes", token, corpo });
  return lerJson(resposta, ehVisao);
}

/** DELETE /alertas/acoes (204) — apaga o alerta; não ter já é ok. */
export async function excluirAlerta(token: string): Promise<void> {
  await chamar({ metodo: "DELETE", caminho: "/alertas/acoes", token });
}

/** A conta não está na lista dos liberados (403 PROIBIDO): a tela do alerta não aparece. */
export function ehAlertaNaoLiberado(erro: unknown): boolean {
  return erro instanceof ApiError && erro.status === 403 && erro.code === "PROIBIDO";
}
