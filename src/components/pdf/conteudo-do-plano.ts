import {
  ROTULO_DIVIDA,
  dataNoFuso,
  formatarData,
  porcentagensInteiras,
  repartirEmReaisInteiros,
  type CartaoMeta,
  type ClasseDivida,
  type Grupo,
  type Marco,
  type Organizacao,
  type Perfil,
  type Plano,
  type Resposta,
} from "@/domain";
import { textos } from "@/domain/textos";
import { formatBRL, formatMeses, formatPct } from "@/lib/format";

/*
  O conteúdo do PDF do plano, sem desenho (testado em conteudo-do-plano.test.ts).

  O PDF diz o MESMO que a tela, com os mesmos números: ele não recalcula nada.
  Lê o que a tela do resultado já montou — a resposta do topo (respostaDoPlano),
  o caminho (caminhoDoPlano), o cartão da meta, a divisão dos potes — e o que o
  plano já traz (resumo, alocações, dívidas, gastos, próximos passos). O que é
  passo do plano (e o que não é) quem decide é o motor: o PDF só repete os
  marcos e as alocações que vierem.

  As frases são as da tela (o prazo colado no nome do passo, como em
  jornada.tsx); as poucas que são só do PDF (títulos de seção, o rodapé) moram
  aqui.
*/

/** O que a tela do resultado entrega pro BotaoPdf: o plano e o que ela já calculou com ele. */
export interface DadosDoPlanoPdf {
  perfil: Perfil;
  plano: Plano;
  /** os potes como a pessoa deixou (valor em R$) */
  grupos: Grupo[];
  /** a divisão já calculada sobre o que sobra */
  organizacao?: Organizacao | null;
  /** a resposta do topo, a mesma da tela */
  resposta: Resposta;
  /** o caminho do plano, os mesmos marcos da tela */
  marcos: Marco[];
  /** a meta à vista, com a mesma projeção do caminho; null sem meta */
  cartaoMeta: CartaoMeta | null;
  /** "hoje" entra por parâmetro, como no domínio: as datas do PDF saem daqui */
  hoje: Date;
}

export interface TopoDoPdf {
  /** "Seu plano · novembro de 2026" */
  eyebrow: string;
  /** "Quitar o cartão", "Fazer a conta fechar" */
  objetivo: string;
  /** "Separe por mês" / "Corte por mês" */
  rotuloValor: string;
  valorMes: number;
  /** "70% do que sobra" / "pra cortar nos custos fixos" */
  linhaValor: string;
  /** "Meta: R$ 40.000 · faltam R$ 5.400"; null sem alvo */
  alvo: string | null;
  /** o "até quando" que não está no caminho: "Em 1 ano, R$ 10.080 guardados", "Meta já garantida"… */
  tempo: string[];
  /** a frase de fechamento: "Os outros R$ 360 são seus, sem culpa." / a frase do corte */
  frase: string | null;
  /** o selo do vale embaixo do fecho, como na tela: "+ R$ 600 de vale pagando contas"; null sem vale pagando */
  vale: string | null;
  /** o 13º nos prazos, quando entra */
  decimo: string | null;
}

export interface PassoDoCaminho {
  /** "Cartão quitado em 3 meses", "Viagem em 2 anos" */
  linha: string;
  /** "até dezembro de 2026", "sem prazo nesse ritmo", "depois do passo de antes", "feito" */
  quando: string;
  estado: Marco["estado"];
  /** sem prazo nesse ritmo: vai em destaque de aviso */
  alerta: boolean;
}

export interface MetaDoPdf {
  nome: string;
  jaTem: number;
  valorAlvo: number;
  /** 0 a 100 */
  pct: number;
  /** "Chega em 8 meses · maio de 2027" / "Já garantida" */
  quando: string;
  alerta: boolean;
  como: string;
}

export interface PoteDoPdf {
  nome: string;
  valor: number;
  pct: number;
  /** "Rende 0,8% ao mês"; null quando não rende */
  rendimento: string | null;
  itens: { nome: string; valor: number; pct: number }[];
}

export interface ConteudoDoPdf {
  /** "dindin-plano-2026-11-26.pdf" */
  nomeDoArquivo: string;
  /** "26/11/2026" */
  geradoEm: string;
  topo: TopoDoPdf;
  /** vazio no plano de corte */
  caminho: PassoDoCaminho[];
  meta: MetaDoPdf | null;
  numeros: {
    entra: number;
    sai: number;
    sobra: { rotulo: "Sobra" | "Falta"; valor: number };
    notas: string[];
  };
  /** a divisão do que sobra; null no corte ou sem base */
  divisao: { base: number; potes: PoteDoPdf[]; livre: { valor: number; pct: number } } | null;
  /** pra onde vai o que a pessoa separa este mês */
  destino: { valor: number; titulo: string; descricao: string }[];
  porque: { titulo: string; texto: string };
  dividas: { nome: string; classe: string; cara: boolean; saldo: number; taxa: string; jurosMes: number }[];
  gastos: { total: number; itens: { nome: string; valor: number; pct: number }[] };
  passos: string[];
  /** só no plano de corte: por onde começar, as outras ideias e a meta do corte */
  corte: { sugestoes: string[]; metaTexto: string } | null;
  aviso: string;
}

/** o mesmo texto da seção "Aviso completo" da tela */
export const AVISO_DO_PDF =
  "Este plano é conteúdo educacional sobre organização financeira, gerado a partir das suas respostas. O dindin não recomenda produtos, bancos, corretoras ou investimentos específicos e não substitui um profissional. Nos termos da Resolução CVM 19, não constitui consultoria de valores mobiliários.";

const NOME_CLASSE: Record<ClasseDivida, string> = { cara: "cara", media: "média", barata: "barata" };

/** Nunca menos de 1: prazo 0 de verdade vira "este mês" antes de chegar aqui (como na jornada). */
const prazo = (meses: number) => formatMeses(Math.max(1, meses));

/** O passo do caminho como a tela escreve: o prazo colado no nome, e o "até quando" embaixo. */
export function passoDoCaminho(marco: Marco): PassoDoCaminho {
  let linha = marco.rotulo;
  if (marco.estado !== "feito" && marco.meses !== null) linha += marco.meses === 0 ? " este mês" : ` em ${prazo(marco.meses)}`;
  let quando: string;
  if (marco.estado === "feito") quando = "feito";
  else if (marco.semPrazo) quando = "sem prazo nesse ritmo";
  else if (marco.meses === null) quando = "depois do passo de antes";
  else quando = marco.mesExtenso ? `até ${marco.mesExtenso}` : "";
  return { linha, quando, estado: marco.estado, alerta: marco.estado !== "feito" && marco.semPrazo };
}

function topoDoPdf(resposta: Resposta): TopoDoPdf {
  if (resposta.modo === "corte") {
    return {
      eyebrow: resposta.eyebrow,
      objetivo: resposta.objetivo,
      rotuloValor: "Corte por mês",
      valorMes: resposta.valorMes,
      linhaValor: resposta.linhaValor,
      alvo: null,
      tempo: [resposta.linhaFalta],
      frase: resposta.frase,
      vale: null,
      decimo: null,
    };
  }
  const { tempo } = resposta;
  /* O prazo do passo de agora já está no caminho, com o nome colado. Aqui só
     entra o "até quando" que não é um passo do caminho. */
  const linhasDoTempo: string[] = [];
  if (tempo.tipo === "ano") linhasDoTempo.push(capitalizar(tempo.texto));
  else if (tempo.tipo === "sem-prazo" || tempo.tipo === "parado" || tempo.tipo === "pronta") {
    linhasDoTempo.push(tempo.texto, tempo.frase);
  }
  return {
    eyebrow: resposta.eyebrow,
    objetivo: resposta.objetivo,
    rotuloValor: "Separe por mês",
    valorMes: resposta.valorMes,
    linhaValor: resposta.pctTexto,
    alvo: resposta.alvo
      ? `${resposta.alvo.rotulo}: ${formatBRL(resposta.alvo.valor)}${resposta.alvo.detalhe ? ` · ${resposta.alvo.detalhe}` : ""}`
      : null,
    tempo: linhasDoTempo,
    frase: resposta.fecho,
    vale: resposta.vale ?? null,
    decimo: resposta.decimo ?? null,
  };
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function metaDoPdf(cartao: CartaoMeta | null): MetaDoPdf | null {
  if (!cartao) return null;
  return {
    nome: cartao.nome,
    jaTem: cartao.jaTem,
    valorAlvo: cartao.valorAlvo,
    pct: cartao.pct,
    quando: cartao.mes ? `${cartao.titulo} · ${cartao.mes}` : cartao.titulo,
    alerta: cartao.estado === "sem-prazo",
    como: cartao.como,
  };
}

function divisaoDoPdf(organizacao: Organizacao | null | undefined): ConteudoDoPdf["divisao"] {
  if (!organizacao || organizacao.base <= 0) return null;
  return {
    base: organizacao.base,
    potes: organizacao.grupos.map((g) => ({
      nome: g.nome,
      valor: g.valor,
      pct: g.pct,
      rendimento: g.rendimentoMensal ? `Rende ${formatPct(g.rendimentoMensal, 2).replace(/,00%$/, "%")} ao mês` : null,
      itens: g.itens.map((item) => ({ nome: item.nome, valor: item.valor, pct: item.pct })),
    })),
    livre: { valor: organizacao.sobra, pct: organizacao.sobraPct },
  };
}

/** "dindin-plano-2026-11-26.pdf", com a data do Brasil */
export function nomeDoArquivoPdf(hoje: Date): string {
  return `dindin-plano-${dataNoFuso(hoje)}.pdf`;
}

/** Tudo o que o PDF mostra, a partir do que a tela já calculou. */
export function conteudoDoPlano(dados: DadosDoPlanoPdf): ConteudoDoPdf {
  const { plano, resposta } = dados;
  const { resumo } = plano;
  const hoje = dataNoFuso(dados.hoje);

  const notas: string[] = [];
  if (resumo.beneficios > 0) notas.push(textos.vales.notaEntra(resumo.beneficios));
  notas.push("Sai = moradia + gastos fixos + parcelas de dívida.");
  if (plano.beneficios.semUso >= 1) notas.push(textos.vales.semUso(plano.beneficios.semUso));

  // reais inteiros que fecham a soma do "Guardar" (o mesmo da seção "Pra onde vai" da tela)
  const comAlocacoes = resposta.modo === "plano" && plano.alocacoes.length > 0;
  const valoresDestino = comAlocacoes
    ? repartirEmReaisInteiros(
        plano.alocacoes.map((a) => a.valor),
        resposta.valorMes,
      )
    : [];

  const pctsGastos = porcentagensInteiras(plano.gastosFixos.map((g) => g.valor));

  return {
    nomeDoArquivo: nomeDoArquivoPdf(dados.hoje),
    geradoEm: formatarData(hoje),
    topo: topoDoPdf(resposta),
    caminho: resposta.modo === "plano" ? dados.marcos.map(passoDoCaminho) : [],
    meta: resposta.modo === "plano" ? metaDoPdf(dados.cartaoMeta) : null,
    numeros: {
      entra: resumo.renda + resumo.beneficios,
      sai: resumo.custoTotal,
      sobra: { rotulo: resumo.excedente < 0 ? "Falta" : "Sobra", valor: Math.abs(resumo.excedente) },
      notas,
    },
    divisao: resposta.modo === "plano" ? divisaoDoPdf(dados.organizacao) : null,
    destino: comAlocacoes
      ? plano.alocacoes.map((a, i) => ({ valor: valoresDestino[i] ?? a.valor, titulo: a.titulo, descricao: a.descricao }))
      : [],
    porque: { titulo: plano.decisao.titulo, texto: plano.decisao.texto },
    dividas: plano.dividas.avaliadas.map((d) => ({
      nome: ROTULO_DIVIDA[d.tipo],
      classe: NOME_CLASSE[d.classe],
      cara: d.classe === "cara",
      saldo: d.saldo,
      taxa: `${formatPct(d.taxaAnual, 1).replace(/,0%$/, "%")} ao ano`,
      jurosMes: d.jurosMensais,
    })),
    gastos: {
      total: resumo.custoFixo,
      itens: plano.gastosFixos.map((g, i) => ({ nome: g.nomeExibido, valor: g.valor, pct: pctsGastos[i] ?? 0 })),
    },
    passos: plano.proximosPassos,
    corte:
      resposta.modo === "corte" && plano.corte
        ? { sugestoes: [...resposta.porOndeComecar.sugestoes, ...plano.corte.sugestoes.slice(2)], metaTexto: plano.corte.metaTexto }
        : null,
    aviso: AVISO_DO_PDF,
  };
}
