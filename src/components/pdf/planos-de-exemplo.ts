import {
  caminhoDoPlano,
  cartaoDaMeta,
  gerarPlano,
  organizarExcedente,
  respostaDoPlano,
  simularRitmos,
  type Grupo,
  type Perfil,
} from "@/domain";
import type { DadosDoPlanoPdf } from "./conteudo-do-plano";

/*
  Planos de exemplo pros testes do PDF (conteudo-do-plano.test.ts e
  documento-do-plano.test.ts), montados com as MESMAS funções que a tela do
  resultado usa (resultado.tsx). Só os testes importam daqui.
*/

export const HOJE = new Date(2026, 10, 26, 12); // 26 de novembro de 2026

/** o que resultado.tsx monta pro BotaoPdf, pelas mesmas funções */
export function dadosDoPlano(perfil: Perfil, outrosPotes: Grupo[] = []): DadosDoPlanoPdf {
  const plano = gerarPlano(perfil, { hoje: HOJE });
  const guardar: Grupo = {
    id: "guardar",
    nome: "Guardar",
    icone: "Sprout",
    valor: plano.aporte,
    contaParaMeta: true,
    doSistema: true,
    itens: [],
  };
  const grupos = [guardar, ...outrosPotes];
  const organizacao = plano.modoCorte ? null : organizarExcedente(plano.resumo.excedente, grupos);
  const caminho = caminhoDoPlano(plano, { meta: perfil.meta, grupos, hoje: HOJE });
  const cartaoMeta = perfil.meta && caminho.meta ? cartaoDaMeta(perfil.meta, caminho.meta, HOJE) : null;
  const resposta = respostaDoPlano(plano, {
    meta: perfil.meta,
    projecaoMeta: caminho.meta?.projecao ?? null,
    simulacoes: simularRitmos(perfil, { hoje: HOJE }),
    grupos,
    hoje: HOJE,
  });
  return { perfil, plano, grupos, organizacao, resposta, marcos: caminho.marcos, cartaoMeta, hoje: HOJE };
}

export const PERFIL_COM_META: Perfil = {
  rendaMensal: 4200,
  tipoRenda: "clt",
  idade: 26,
  moradia: "aluguel",
  custoMoradia: 1300,
  gastosFixos: [
    { categoria: "mercado", valor: 650 },
    { categoria: "internet", valor: 110 },
    { categoria: "celular", valor: 60 },
    { categoria: "academia", valor: 99.9 },
  ],
  dividas: [{ tipo: "rotativo", saldo: 1800 }],
  guardado: 800,
  meta: { tipo: "viagem", valorAlvo: 8000 },
};

export const FERIAS: Grupo = {
  id: "ferias",
  nome: "Férias",
  icone: "Plane",
  valor: 150,
  contaParaMeta: false,
  rendimentoMensal: 0.008,
  itens: [{ id: "passagem", nome: "Passagem", valor: 100 }],
};

/** o máximo que a tela deixa: com o Guardar, 6 potes de 5 itens (MAX_GRUPOS × MAX_ITENS_POR_GRUPO) */
export const POTES_CHEIOS: Grupo[] = ["Casa", "Presentes", "Estudos", "Saúde", "Lazer"].map((nome, p) => ({
  id: `pote-${p}`,
  nome,
  icone: "Tag",
  valor: 100,
  contaParaMeta: false,
  itens: Array.from({ length: 5 }, (_, i) => ({ id: `pote-${p}-item-${i}`, nome: `${nome} ${i + 1}`, valor: 20 })),
}));

/** a conta não fecha: o plano é de corte */
export const PERFIL_NO_VERMELHO: Perfil = {
  rendaMensal: 2000,
  tipoRenda: "clt",
  idade: 22,
  moradia: "aluguel",
  custoMoradia: 1500,
  gastosFixos: [
    { categoria: "mercado", valor: 600 },
    { categoria: "streaming", valor: 80 },
    { categoria: "celular", valor: 90 },
  ],
  dividas: [],
  guardado: 0,
};
