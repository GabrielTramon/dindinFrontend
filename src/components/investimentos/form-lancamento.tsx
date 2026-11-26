"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { mensagemDeErro } from "@/components/conta/comum";
import { ctaClasses } from "@/components/layout/cta-link";
import { Segmented } from "@/components/ui/segmented";
import {
  CASAS_PRECO,
  NOME_LANCAMENTO,
  TIPOS_LANCAMENTO,
  classeDoCatalogo,
  formatarQuantidade,
  posicaoAte,
  type Investimento,
  type Lancamento,
} from "@/domain";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CampoData, CampoDecimal, CampoDinheiro } from "./campos";
import { focarPrimeiroErro } from "./drawer-adicionar";
import { errosDoServidor, montarLancamento, rascunhoDeLancamento, totalDigitado, type Erros, type RascunhoLancamento } from "./formulario";
import type { AcoesCarteira } from "./usar-carteira";
import { ehSessaoVencida } from "./usar-carteira";

/*
  Uma operação: registrar (compra/aplicação, venda/resgate, provento) ou
  corrigir uma que já existe. Na venda de cotas, a frase "Em {data} você tinha
  X" usa a mesma conta do servidor (posicaoAte, sem a própria operação), e o
  servidor confere a sequência inteira de novo — a venda maior que a posição
  volta 422 com a frase pronta, que cai no campo da quantidade.

  "Resgatei tudo" (modo valor) grava também o saldo zerado no dia: é isso que
  encerra o investimento, mesmo que o resgate traga mais do que foi aplicado.
*/

/** as frases de cada operação, com o gênero certo ("Provento registrado", "Aplicação registrada") */
const FRASES = {
  cotas: {
    compra: { botao: "Registrar compra", pronto: "Compra registrada." },
    venda: { botao: "Registrar venda", pronto: "Venda registrada." },
    provento: { botao: "Registrar provento", pronto: "Provento registrado." },
  },
  valor: {
    compra: { botao: "Registrar aplicação", pronto: "Aplicação registrada." },
    venda: { botao: "Registrar resgate", pronto: "Resgate registrado." },
    provento: { botao: "Registrar rendimento", pronto: "Rendimento registrado." },
  },
} as const;

export function FormLancamento({
  investimento,
  lancamento,
  hoje,
  acoes,
  onPronto,
  onCancelar,
}: {
  investimento: Investimento;
  /** a operação que está sendo corrigida; ausente = nova */
  lancamento?: Lancamento;
  hoje: string;
  acoes: AcoesCarteira;
  onPronto: (mensagem: string) => void;
  onCancelar: () => void;
}) {
  const c = classeDoCatalogo(investimento.classe);
  const nomes = NOME_LANCAMENTO[c.modo];
  const [r, setR] = useState<RascunhoLancamento>(() => rascunhoDeLancamento(hoje, lancamento));
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const focoPendente = useRef(false);

  useEffect(() => {
    if (!focoPendente.current) return;
    focoPendente.current = false;
    focarPrimeiroErro("operacao", erros);
  }, [erros]);

  function mudar(parcial: Partial<RascunhoLancamento>) {
    setR((atual) => ({ ...atual, ...parcial }));
    setErros((e) => {
      const sem = { ...e };
      for (const k of Object.keys(parcial)) delete sem[k];
      return sem;
    });
  }

  const cotas = c.modo === "cotas";
  const negociacao = r.tipo !== "provento";
  // quanto tinha no dia, sem contar a própria operação (quando é correção)
  const outras = investimento.lancamentos.filter((l) => l.id !== lancamento?.id);
  const tinha = r.data ? posicaoAte(investimento.classe, outras, r.data) : null;
  const total = cotas && negociacao ? totalDigitado(r.quantidade, r.preco, r.custos, r.tipo) : null;

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const montado = montarLancamento(r, investimento.classe, hoje);
    if (!montado.ok) {
      focoPendente.current = true;
      setErros(montado.erros);
      setErroGeral(null);
      return;
    }
    setEnviando(true);
    setErroGeral(null);
    try {
      const { lancamento: dados, zerarSaldo } = montado.valor;
      if (lancamento) await acoes.substituirLancamento(investimento.id, lancamento.id, dados);
      else await acoes.registrarLancamento(investimento.id, dados);
      if (zerarSaldo) await acoes.definirCotacao(investimento.id, { data: dados.data, valor: 0 });
      onPronto(lancamento ? "Operação corrigida." : FRASES[c.modo][dados.tipo].pronto);
    } catch (erro) {
      if (ehSessaoVencida(erro)) return;
      const porCampo = errosDoServidor(erro);
      if (porCampo && Object.keys(porCampo).length > 0) {
        focoPendente.current = true;
        setErros(porCampo);
      }
      setErroGeral(mensagemDeErro(erro));
    } finally {
      setEnviando(false);
    }
  }

  const opcoes = TIPOS_LANCAMENTO.map((t) => ({ value: t, label: t === "provento" && !cotas ? "Rendimento" : nomes[t] }));

  return (
    <form noValidate onSubmit={enviar} className="grid gap-5">
      <Segmented
        name="operacao-tipo"
        label="O que aconteceu"
        options={opcoes}
        value={r.tipo}
        onChange={(tipo) => mudar({ tipo, resgatouTudo: false })}
        size="sm"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoData id="operacao-data" label="Data" value={r.data} onChange={(data) => mudar({ data })} max={hoje} erro={erros.data} />
        {cotas && negociacao ? (
          <>
            <CampoDecimal
              id="operacao-quantidade"
              label="Quantidade"
              value={r.quantidade}
              onChange={(quantidade) => mudar({ quantidade })}
              casas={c.casasQuantidade}
              placeholder="0"
              erro={erros.quantidade}
              dica={
                r.tipo === "venda" && tinha
                  ? tinha.quantidade > 0
                    ? `Nessa data você tinha ${formatarQuantidade(tinha.quantidade, investimento.classe)}.`
                    : "Nessa data você ainda não tinha nada pra vender."
                  : undefined
              }
            />
            <CampoDecimal
              id="operacao-preco"
              label="Preço de cada"
              prefixo="R$"
              value={r.preco}
              onChange={(preco) => mudar({ preco })}
              casas={CASAS_PRECO}
              placeholder="0,00"
              erro={erros.preco}
            />
            <CampoDinheiro
              id="operacao-custos"
              label="Taxas (opcional)"
              value={r.custos}
              onChange={(custos) => mudar({ custos })}
              erro={erros.custos}
            />
          </>
        ) : (
          <CampoDinheiro
            id="operacao-valor"
            label={r.tipo === "provento" ? "Quanto caiu na conta" : r.tipo === "compra" ? "Valor aplicado" : "Valor resgatado"}
            value={r.valor}
            onChange={(valor) => mudar({ valor })}
            erro={erros.valor}
          />
        )}
      </div>

      {total !== null && (
        <p className="rounded-xl bg-accent px-4 py-3 text-sm font-bold text-accent-foreground tnum">
          {r.tipo === "venda" ? "Você recebe" : "Total da compra"}: {formatBRL(total, { centavos: true })}
        </p>
      )}

      {!cotas && r.tipo === "venda" && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border bg-card px-4 py-3">
          <input
            type="checkbox"
            checked={r.resgatouTudo}
            onChange={(e) => mudar({ resgatouTudo: e.target.checked })}
            className="mt-0.5 size-5 shrink-0 accent-primary"
          />
          <span className="grid gap-0.5">
            <span className="font-bold">Resgatei tudo</span>
            <span className="text-sm text-pretty text-muted-foreground">O saldo zera nessa data e o investimento vai pros encerrados.</span>
          </span>
        </label>
      )}

      {r.tipo === "provento" && (
        <p className="text-sm text-pretty text-muted-foreground">
          {cotas
            ? "Dividendos, juros sobre capital ou rendimentos: o valor que caiu na sua conta."
            : "Juros ou rendimentos pagos na sua conta, fora do saldo do investimento."}
        </p>
      )}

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
            {enviando ? "Salvando…" : lancamento ? "Salvar a correção" : FRASES[c.modo][r.tipo].botao}
          </button>
        </div>
      </div>
    </form>
  );
}
