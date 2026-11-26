"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dataNoFuso, inicioDosIndices, type Cotacao, type Indices, type Investimento } from "@/domain";
import { ApiError } from "@/lib/api";
import {
  alterarInvestimento,
  buscarIndices,
  criarInvestimento,
  definirCotacao,
  excluirInvestimento,
  listarInvestimentos,
  registrarLancamento,
  removerCotacao,
  removerLancamento,
  substituirLancamento,
  type AlteracaoInvestimento,
  type LancamentoEnvio,
  type NovoInvestimento,
} from "@/lib/api-investimentos";
import type { Sessao } from "@/lib/sessao";

/*
  A carteira da pessoa, vinda da API, e as mudanças nela. A tela recebe a
  lista pronta e chama as ações; cada ação espera a resposta do servidor (que
  devolve o investimento inteiro) e troca só aquele item — nada de otimismo:
  a regra da venda maior que a posição é do servidor, e um "deu certo" que
  depois volta atrás confunde mais do que meio segundo de espera.

  401 em qualquer pedido = a sessão venceu: `onSessaoVencida` tira a sessão e a
  tela volta pro formulário de entrar. Os outros erros sobem pra quem chamou
  (o formulário põe a frase no campo certo, pelo `details`).
*/

export type EstadoCarteira =
  | { tipo: "carregando" }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "pronta"; investimentos: Investimento[] };

export interface AcoesCarteira {
  criar(novo: NovoInvestimento): Promise<Investimento>;
  alterar(id: string, alteracao: AlteracaoInvestimento): Promise<Investimento>;
  excluir(id: string): Promise<void>;
  registrarLancamento(id: string, lancamento: LancamentoEnvio): Promise<Investimento>;
  substituirLancamento(id: string, lancamentoId: string, lancamento: LancamentoEnvio): Promise<Investimento>;
  removerLancamento(id: string, lancamentoId: string): Promise<Investimento>;
  definirCotacao(id: string, cotacao: Cotacao): Promise<Investimento>;
  removerCotacao(id: string, data: string): Promise<Investimento>;
}

export function ehSessaoVencida(erro: unknown): boolean {
  return erro instanceof ApiError && erro.status === 401;
}

/** O dia de hoje no Brasil, uma vez por montagem (a tela aberta na virada do dia segue o dia em que abriu). */
export function useHoje(): string {
  const [hoje] = useState(() => dataNoFuso(new Date()));
  return hoje;
}

export function useCarteira(sessao: Sessao, onSessaoVencida: () => void) {
  const token = sessao.accessToken;
  const [estado, setEstado] = useState<EstadoCarteira>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  // o aviso de sessão vencida muda de identidade a cada render de quem usa: lido por ref
  const vencida = useRef(onSessaoVencida);
  useEffect(() => {
    vencida.current = onSessaoVencida;
  });

  useEffect(() => {
    let vivo = true;
    listarInvestimentos(token).then(
      (investimentos) => {
        if (vivo) setEstado({ tipo: "pronta", investimentos });
      },
      (erro: unknown) => {
        if (!vivo) return;
        if (ehSessaoVencida(erro)) vencida.current();
        else setEstado({ tipo: "erro", mensagem: erro instanceof Error ? erro.message : String(erro) });
      },
    );
    return () => {
      vivo = false;
    };
  }, [token, tentativa]);

  const recarregar = useCallback(() => {
    setEstado({ tipo: "carregando" });
    setTentativa((t) => t + 1);
  }, []);

  /*
    Os índices oficiais (CDI, Selic, IPCA) só quando algum investimento rende
    por eles, desde a data mais antiga desses títulos. Uma busca por data de
    início: investimento novo mais antigo busca de novo; falha (rede, API sem a
    rota) fica guardada como "sem índice" — a carteira cai pro saldo informado
    e avisa, sem tentar em laço.
  */
  const desdeIndices = useMemo(() => (estado.tipo === "pronta" ? inicioDosIndices(estado.investimentos) : null), [estado]);
  const [indices, setIndices] = useState<{ desde: string; valor: Indices } | null>(null);
  const cobre = indices !== null && desdeIndices !== null && indices.desde <= desdeIndices;

  useEffect(() => {
    if (desdeIndices === null || cobre) return;
    let vivo = true;
    buscarIndices(token, desdeIndices).then(
      (valor) => {
        if (vivo) setIndices({ desde: desdeIndices, valor });
      },
      (erro: unknown) => {
        if (!vivo) return;
        if (ehSessaoVencida(erro)) vencida.current();
        else setIndices({ desde: desdeIndices, valor: {} });
      },
    );
    return () => {
      vivo = false;
    };
  }, [token, desdeIndices, cobre]);

  const acoes = useMemo<AcoesCarteira>(() => {
    /** roda o pedido; 401 tira a sessão; qualquer erro sobe pra quem chamou */
    async function pedir<T>(pedido: () => Promise<T>): Promise<T> {
      try {
        return await pedido();
      } catch (erro) {
        if (ehSessaoVencida(erro)) vencida.current();
        throw erro;
      }
    }

    /** troca (ou acrescenta no fim) o investimento que voltou do servidor */
    function trocar(atualizado: Investimento): Investimento {
      setEstado((atual) => {
        if (atual.tipo !== "pronta") return atual;
        const existe = atual.investimentos.some((i) => i.id === atualizado.id);
        return {
          tipo: "pronta",
          investimentos: existe
            ? atual.investimentos.map((i) => (i.id === atualizado.id ? atualizado : i))
            : [...atual.investimentos, atualizado],
        };
      });
      return atualizado;
    }

    return {
      criar: async (novo) => trocar(await pedir(() => criarInvestimento(token, novo))),
      alterar: async (id, alteracao) => trocar(await pedir(() => alterarInvestimento(token, id, alteracao))),
      excluir: async (id) => {
        await pedir(() => excluirInvestimento(token, id));
        setEstado((atual) =>
          atual.tipo === "pronta" ? { tipo: "pronta", investimentos: atual.investimentos.filter((i) => i.id !== id) } : atual,
        );
      },
      registrarLancamento: async (id, lancamento) => trocar(await pedir(() => registrarLancamento(token, id, lancamento))),
      substituirLancamento: async (id, lancamentoId, lancamento) =>
        trocar(await pedir(() => substituirLancamento(token, id, lancamentoId, lancamento))),
      removerLancamento: async (id, lancamentoId) => trocar(await pedir(() => removerLancamento(token, id, lancamentoId))),
      definirCotacao: async (id, cotacao) => trocar(await pedir(() => definirCotacao(token, id, cotacao))),
      removerCotacao: async (id, data) => trocar(await pedir(() => removerCotacao(token, id, data))),
    };
  }, [token]);

  return {
    estado,
    recarregar,
    acoes,
    indices: indices?.valor ?? SEM_INDICES,
    /** false só enquanto a busca dos índices que a carteira precisa está no ar */
    indicesProntos: desdeIndices === null || cobre,
  };
}

const SEM_INDICES: Indices = {};
