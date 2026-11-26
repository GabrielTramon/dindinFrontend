"use client";

import { useState, type FormEvent } from "react";
import { mensagemDeErro } from "@/components/conta/comum";
import { ctaClasses } from "@/components/layout/cta-link";
import {
  CASAS_PRECO,
  cotacaoSchemaDe,
  erroDeDataNoFuturo,
  formatarData,
  formatarPreco,
  modoDaClasse,
  type AvaliacaoInvestimento,
} from "@/domain";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CampoData, CampoDecimal, CampoDinheiro } from "./campos";
import { errosDoServidor, type Erros } from "./formulario";
import type { AcoesCarteira } from "./usar-carteira";
import { ehSessaoVencida } from "./usar-carteira";

/*
  Atualizar quanto o investimento vale: o preço de UMA unidade (cotas) ou o
  saldo inteiro (modo valor), num dia — hoje, por padrão. Uma por dia: gravar
  de novo no mesmo dia troca a de antes. É o que tira a carteira do "preço da
  última operação" e mostra o ganho de verdade.
*/

export function FormCotacao({
  avaliacao,
  hoje,
  acoes,
  onPronto,
  onCancelar,
}: {
  avaliacao: AvaliacaoInvestimento;
  hoje: string;
  acoes: AcoesCarteira;
  onPronto: (mensagem: string) => void;
  onCancelar: () => void;
}) {
  const inv = avaliacao.investimento;
  const cotas = modoDaClasse(inv.classe) === "cotas";
  const [data, setData] = useState(hoje);
  const [valor, setValor] = useState<number | undefined>(undefined);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const atual = cotas
    ? avaliacao.preco !== null
      ? `Hoje a carteira usa ${formatarPreco(avaliacao.preco)} por unidade (${avaliacao.fonte === "cotacao" ? "o preço que você informou" : "o da última operação"}${avaliacao.dataDaFonte ? `, de ${formatarData(avaliacao.dataDaFonte)}` : ""}).`
      : null
    : `Hoje a carteira mostra ${formatBRL(avaliacao.valor, { centavos: true })}.`;

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const lida = cotacaoSchemaDe(inv.classe).safeParse({ data, valor });
    const novos: Erros = {};
    if (!lida.success) for (const issue of lida.error.issues) novos[String(issue.path[0])] ??= issue.message;
    const futuro = erroDeDataNoFuturo(data, hoje);
    if (futuro) novos.data ??= futuro;
    if (!lida.success || Object.keys(novos).length > 0) {
      setErros(novos);
      document.getElementById(novos.data ? "cotacao-data" : "cotacao-valor")?.focus();
      return;
    }
    setEnviando(true);
    setErroGeral(null);
    try {
      await acoes.definirCotacao(inv.id, lida.data);
      onPronto(cotas ? "Preço atualizado." : "Saldo atualizado.");
    } catch (erro) {
      if (ehSessaoVencida(erro)) return;
      const porCampo = errosDoServidor(erro);
      if (porCampo) setErros({ ...porCampo, ...(porCampo.hoje ? { valor: porCampo.hoje } : {}) });
      setErroGeral(mensagemDeErro(erro));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form noValidate onSubmit={enviar} className="grid gap-5">
      {atual && <p className="text-sm text-pretty text-ink-2">{atual}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {cotas ? (
          <CampoDecimal
            id="cotacao-valor"
            label="Preço de cada"
            prefixo="R$"
            value={valor}
            onChange={(v) => {
              setValor(v);
              setErros((e) => ({ ...e, valor: undefined }));
            }}
            casas={CASAS_PRECO}
            placeholder="0,00"
            erro={erros.valor}
          />
        ) : (
          <CampoDinheiro
            id="cotacao-valor"
            label="Saldo"
            value={valor}
            onChange={(v) => {
              setValor(v);
              setErros((e) => ({ ...e, valor: undefined }));
            }}
            erro={erros.valor}
            dica="Quanto o extrato mostra, bruto"
          />
        )}
        <CampoData
          id="cotacao-data"
          label="Data"
          value={data}
          onChange={(d) => {
            setData(d);
            setErros((e) => ({ ...e, data: undefined }));
          }}
          max={hoje}
          erro={erros.data}
        />
      </div>
      <div className="grid gap-3 border-t pt-5">
        {erroGeral && (
          <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-pretty text-warn">
            {erroGeral}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancelar} className={ctaClasses("ghost", "lg")}>
            Cancelar
          </button>
          <button type="submit" disabled={enviando} className={cn(ctaClasses("primary", "lg"), "sm:min-w-44")}>
            {enviando ? "Salvando…" : cotas ? "Salvar o preço" : "Salvar o saldo"}
          </button>
        </div>
      </div>
    </form>
  );
}
