import {
  classeDoCatalogo,
  detalheDoInvestimento,
  fimDoMes,
  mesDaData,
  mesesEntre,
  somarMeses,
  tituloDoInvestimento,
  type BalancoDoPeriodo,
  type ClasseInvestimento,
  type MesDaCarteira,
} from "@/domain";
import { arredondar } from "@/lib/format";

/*
  O balanço por período (pedido do dono, 27/11/2026: "comecei o mês com X e
  terminei com Y, ou seja teve lucro de tanto em tais coisas e prejuízo em
  tanto em tais coisas… separar por mês, por semestre e por ano"). A conta de
  cada investimento é do domínio (`balancoDoPeriodo`, em carteira.ts); aqui
  mora o jeito de mostrar, puro e testado (balanco.test.ts):

  - os períodos de calendário (um mês, um semestre, um ano), com o nome por
    extenso e a navegação de um pro outro, do primeiro investimento até hoje;
  - as linhas de "onde ganhou" e "onde perdeu", por investimento ou por tipo;
  - o resultado de cada mês do semestre ou do ano, sobre a evolução mês a mês
    (a mesma conta do "Rendeu": dinheiro posto não é lucro).

  Diferente do filtro de período do topo (janelas de 3, 6, 12 meses, que valem
  pros gráficos), aqui o período é do calendário: "como foi outubro?".
*/

// ── os períodos ──────────────────────────────────────────────────────────────

export const ESCALAS = ["mes", "semestre", "ano"] as const;
export type Escala = (typeof ESCALAS)[number];

export const OPCOES_DE_ESCALA: readonly { value: Escala; label: string }[] = [
  { value: "mes", label: "Mês" },
  { value: "semestre", label: "Semestre" },
  { value: "ano", label: "Ano" },
];

const NOMES_DOS_MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export interface PeriodoDoBalanco {
  escala: Escala;
  /** "2026-11" (mês), "2026-2" (2º semestre), "2026" (ano) */
  chave: string;
  /** o primeiro dia */
  de: string;
  /** o último dia que conta: o fim do período, ou hoje no período que ainda corre */
  ate: string;
  /** "novembro de 2026", "2º semestre de 2026", "2026" */
  nome: string;
  /** o período ainda não acabou: vai até hoje */
  emAndamento: boolean;
  /** os meses do período que já começaram ("2026-07" … "2026-11") */
  meses: string[];
}

/** o primeiro e o último mês do período */
function mesesDaChave(escala: Escala, chave: string): [string, string] {
  if (escala === "mes") return [chave, chave];
  const ano = chave.slice(0, 4);
  if (escala === "ano") return [`${ano}-01`, `${ano}-12`];
  return chave.endsWith("-1") ? [`${ano}-01`, `${ano}-06`] : [`${ano}-07`, `${ano}-12`];
}

/** "novembro de 2026" (sempre minúsculo: a tela põe a maiúscula onde precisa) */
export function nomeDoMes(mes: string): string {
  return `${NOMES_DOS_MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
}

/** A chave do período de `escala` que contém o mês. */
export function chaveDoMes(escala: Escala, mes: string): string {
  if (escala === "mes") return mes;
  const ano = mes.slice(0, 4);
  if (escala === "ano") return ano;
  return `${ano}-${Number(mes.slice(5, 7)) <= 6 ? 1 : 2}`;
}

export function periodoDoBalanco(escala: Escala, chave: string, hoje: string): PeriodoDoBalanco {
  const [primeiro, ultimo] = mesesDaChave(escala, chave);
  const fim = fimDoMes(ultimo);
  const emAndamento = fim > hoje;
  const mesDeHoje = mesDaData(hoje);
  const ano = chave.slice(0, 4);
  const nome =
    escala === "mes" ? nomeDoMes(chave) : escala === "ano" ? ano : `${chave.endsWith("-1") ? "1º" : "2º"} semestre de ${ano}`;
  return {
    escala,
    chave,
    de: `${primeiro}-01`,
    ate: emAndamento ? hoje : fim,
    nome,
    emAndamento,
    meses: mesesEntre(primeiro, ultimo < mesDeHoje ? ultimo : mesDeHoje),
  };
}

/**
 * Os períodos que dá pra ver, do mais antigo ao de hoje: do que tem o primeiro
 * investimento (`primeiroMes`) até o que tem hoje. Sem investimento, só o de hoje.
 */
export function chavesDoBalanco(escala: Escala, primeiroMes: string | null, hoje: string): string[] {
  const mesDeHoje = mesDaData(hoje);
  const inicio = primeiroMes !== null && primeiroMes < mesDeHoje ? primeiroMes : mesDeHoje;
  const chaves: string[] = [];
  for (let mes = inicio; mes <= mesDeHoje; mes = somarMeses(mes, 1)) {
    const chave = chaveDoMes(escala, mes);
    if (chaves[chaves.length - 1] !== chave) chaves.push(chave);
  }
  return chaves;
}

/** O mês do primeiro investimento (a primeira operação até hoje); null sem nenhum. */
export function primeiroMesDaCarteira(evolucao: readonly MesDaCarteira[]): string | null {
  return evolucao[0]?.mes ?? null;
}

/**
 * Trocar de escala leva pro período que contém o fim do que estava aberto:
 * vendo outubro e tocando "Ano", abre o ano de outubro (não o de hoje).
 */
export function chaveAoTrocarDeEscala(de: PeriodoDoBalanco, para: Escala): string {
  return chaveDoMes(para, mesDaData(de.ate));
}

// ── onde ganhou, onde perdeu ─────────────────────────────────────────────────

export const AGRUPAMENTOS = ["investimento", "tipo"] as const;
export type Agrupamento = (typeof AGRUPAMENTOS)[number];

export const OPCOES_DE_AGRUPAMENTO: readonly { value: Agrupamento; label: string }[] = [
  { value: "investimento", label: "Por investimento" },
  { value: "tipo", label: "Por tipo" },
];

export interface LinhaDoBalanco {
  chave: string;
  nome: string;
  detalhe: string;
  classe: ClasseInvestimento;
  /** por investimento: o investimento (a linha abre ele) */
  investimentoId?: string;
  /** o lucro (positivo) ou o prejuízo (negativo) no período */
  resultado: number;
  /** sobre o que valia no começo mais o que entrou; null sem base */
  resultadoPct: number | null;
  /** quantos dos investimentos da linha ficaram sem preço novo no período */
  semPrecoNovo: number;
}

export function linhasPorInvestimento(balanco: BalancoDoPeriodo): LinhaDoBalanco[] {
  return balanco.itens.map((item) => ({
    chave: item.investimento.id,
    nome: tituloDoInvestimento(item.investimento),
    detalhe: detalheDoInvestimento(item.investimento),
    classe: item.investimento.classe,
    investimentoId: item.investimento.id,
    resultado: item.resultado,
    resultadoPct: item.resultadoPct,
    semPrecoNovo: item.semPrecoNovo ? 1 : 0,
  }));
}

/** Um tipo por linha: a soma dos investimentos dele; a % é sobre a base somada. */
export function linhasPorTipo(balanco: BalancoDoPeriodo): LinhaDoBalanco[] {
  const porTipo = new Map<ClasseInvestimento, { resultado: number; base: number; quantos: number; semPrecoNovo: number }>();
  for (const item of balanco.itens) {
    const classe = item.investimento.classe;
    const atual = porTipo.get(classe) ?? { resultado: 0, base: 0, quantos: 0, semPrecoNovo: 0 };
    porTipo.set(classe, {
      resultado: atual.resultado + item.resultado,
      base: atual.base + item.inicial + item.aportes,
      quantos: atual.quantos + 1,
      semPrecoNovo: atual.semPrecoNovo + (item.semPrecoNovo ? 1 : 0),
    });
  }
  return [...porTipo.entries()].map(([classe, t]) => {
    const resultado = arredondar(t.resultado);
    return {
      chave: classe,
      nome: classeDoCatalogo(classe).nome,
      detalhe: t.quantos === 1 ? "1 investimento" : `${t.quantos} investimentos`,
      classe,
      resultado,
      resultadoPct: t.base > 0 ? resultado / t.base : null,
      semPrecoNovo: t.semPrecoNovo,
    };
  });
}

export interface GanhosEPerdas {
  /** do maior lucro pro menor */
  ganhos: LinhaDoBalanco[];
  /** do maior prejuízo pro menor */
  perdas: LinhaDoBalanco[];
  /** as que ficaram no zero (menos de R$ 1 pra mais ou pra menos: na tela seria "R$ 0") */
  zeradas: LinhaDoBalanco[];
  totalGanhos: number;
  totalPerdas: number;
}

/** Abaixo disso a tela mostraria "R$ 0" (dinheiro sem centavos): nem lucro nem prejuízo. */
const MENOS_DE_UM_REAL = 0.5;

export function separarGanhosEPerdas(linhas: readonly LinhaDoBalanco[]): GanhosEPerdas {
  const pelaOrdem = (a: LinhaDoBalanco, b: LinhaDoBalanco) => Math.abs(b.resultado) - Math.abs(a.resultado) || a.nome.localeCompare(b.nome, "pt-BR");
  const ganhos = linhas.filter((l) => l.resultado >= MENOS_DE_UM_REAL).sort(pelaOrdem);
  const perdas = linhas.filter((l) => l.resultado <= -MENOS_DE_UM_REAL).sort(pelaOrdem);
  const zeradas = linhas.filter((l) => Math.abs(l.resultado) < MENOS_DE_UM_REAL);
  return {
    ganhos,
    perdas,
    zeradas,
    totalGanhos: arredondar(ganhos.reduce((s, l) => s + l.resultado, 0)),
    totalPerdas: arredondar(perdas.reduce((s, l) => s + l.resultado, 0)),
  };
}

// ── mês a mês dentro do semestre ou do ano ───────────────────────────────────

export interface ResultadoDoMes {
  mes: string;
  /** o lucro (positivo) ou o prejuízo (negativo) do mês; 0 antes da carteira */
  resultado: number;
}

/**
 * O resultado de cada mês, sobre a evolução mês a mês: vale no fim − valia no
 * fim do mês de antes − o que entrou + o que saiu + os proventos. É o mesmo
 * número do balanço daquele mês (há teste cruzando os dois).
 */
export function resultadoPorMes(evolucao: readonly MesDaCarteira[], meses: readonly string[]): ResultadoDoMes[] {
  const indice = new Map(evolucao.map((m, i) => [m.mes, i]));
  return meses.map((mes) => {
    const i = indice.get(mes);
    if (i === undefined) return { mes, resultado: 0 };
    const m = evolucao[i]!;
    const antes = i > 0 ? evolucao[i - 1]!.patrimonio : 0;
    return { mes, resultado: arredondar(m.patrimonio - antes - m.aportes + m.resgates + m.proventos) };
  });
}
