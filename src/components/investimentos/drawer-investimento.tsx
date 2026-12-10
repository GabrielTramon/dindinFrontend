"use client";

import { ArrowLeft, Pencil, Plus, RefreshCw, Trash } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { mensagemDeErro } from "@/components/conta/comum";
import { ctaClasses } from "@/components/layout/cta-link";
import { Drawer } from "@/components/ui/drawer";
import { IconButton } from "@/components/ui/icon-button";
import {
  NOME_LANCAMENTO,
  classeDoCatalogo,
  detalheDoInvestimento,
  dinheiroDoLancamento,
  emOrdem,
  formatarData,
  formatarPreco,
  formatarQuantidade,
  textoDaRentabilidade,
  tituloDoInvestimento,
  type AvaliacaoInvestimento,
  type Lancamento,
} from "@/domain";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { focarPrimeiroErro } from "./drawer-adicionar";
import { FormCotacao } from "./form-cotacao";
import { FormInvestimento } from "./form-investimento";
import { FormLancamento } from "./form-lancamento";
import { errosDoServidor, montarAlteracao, rascunhoDe, type Erros, type RascunhoInvestimento } from "./formulario";
import { precisaAtualizar, textoDaFonte } from "./lista-investimentos";
import { Variacao } from "./resumo-carteira";
import type { AcoesCarteira } from "./usar-carteira";
import { ehSessaoVencida } from "./usar-carteira";

/*
  Um investimento aberto: quanto vale, de onde veio esse valor, a posição e o
  histórico — e o que dá pra fazer com ele. As ações trocam a VISTA dentro da
  mesma gaveta (registrar operação, atualizar o preço/saldo, editar, excluir),
  em vez de abrir uma gaveta em cima da outra: um foco preso só, e o "voltar"
  sempre leva pro detalhe.

  A avaliação vem de cima, recalculada a cada resposta do servidor: o que a
  gaveta mostra é sempre o que a carteira mostra.
*/

/** A linha embaixo do título da gaveta: o tipo e o que ajuda a reconhecer, sem repetir ("Ação · Ação"). */
function descricaoDoInvestimento(inv: AvaliacaoInvestimento["investimento"]): string {
  const c = classeDoCatalogo(inv.classe);
  if (c.modo === "cotas") return inv.nome ? `${c.singular} · ${inv.nome}` : c.singular;
  const detalhe = detalheDoInvestimento(inv);
  return detalhe === c.nome || detalhe === c.singular ? c.nome : `${c.nome} · ${detalhe}`;
}

type Vista =
  | { tipo: "detalhe" }
  | { tipo: "operacao"; lancamento?: Lancamento }
  | { tipo: "cotacao" }
  | { tipo: "editar" }
  | { tipo: "excluir" };

interface Props {
  /** o investimento aberto; null = gaveta fechada */
  avaliacao: AvaliacaoInvestimento | null;
  onFechar: () => void;
  hoje: string;
  acoes: AcoesCarteira;
  avisar: (mensagem: string) => void;
}

export function DrawerInvestimento({ avaliacao, onFechar, hoje, acoes, avisar }: Props) {
  const [vista, setVista] = useState<Vista>({ tipo: "detalhe" });
  // durante a animação de fechar, a gaveta continua mostrando o último investimento
  const [ultima, setUltima] = useState(avaliacao);
  if (avaliacao !== null && avaliacao !== ultima) setUltima(avaliacao);
  const a = avaliacao ?? ultima;

  /* A confirmação do que foi feito DENTRO da gaveta aparece nela, no topo do
     detalhe — não num aviso flutuante: com a gaveta (modal) aberta, o aviso
     fica inerte embaixo da tela, por cima dos botões, e não dá nem pra fechar.
     O aviso flutuante (`avisar`) fica pro que fecha a gaveta (excluir). */
  const [recado, setRecado] = useState<{ texto: string; n: number } | null>(null);
  useEffect(() => {
    if (!recado) return;
    const timer = window.setTimeout(() => setRecado(null), 5000);
    return () => window.clearTimeout(timer);
  }, [recado]);
  const confirmar = (texto: string) => setRecado((r) => ({ texto, n: (r?.n ?? 0) + 1 }));

  if (!a) return null;
  const inv = a.investimento;
  const cotas = a.modo === "cotas";
  const titulo = tituloDoInvestimento(inv);

  const tituloDaVista =
    vista.tipo === "operacao"
      ? vista.lancamento
        ? "Corrigir operação"
        : "Registrar operação"
      : vista.tipo === "cotacao"
        ? cotas
          ? "Atualizar o preço"
          : "Atualizar o saldo"
        : vista.tipo === "editar"
          ? "Editar dados"
          : vista.tipo === "excluir"
            ? `Excluir ${titulo}?`
            : titulo;

  const voltar = () => setVista({ tipo: "detalhe" });
  const pronto = (mensagem: string) => {
    confirmar(mensagem);
    voltar();
  };

  return (
    <Drawer
      open={avaliacao !== null}
      onOpenChange={(aberto) => {
        if (!aberto) onFechar();
      }}
      onOpenChangeComplete={(aberto) => {
        if (!aberto) {
          setVista({ tipo: "detalhe" });
          setRecado(null);
        }
      }}
      title={tituloDaVista}
      description={vista.tipo === "detalhe" ? descricaoDoInvestimento(inv) : titulo}
    >
      {vista.tipo !== "detalhe" && (
        <button
          type="button"
          onClick={voltar}
          className="press -mt-2 mb-4 inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-bold text-ink-2 outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Voltar
        </button>
      )}

      {vista.tipo === "detalhe" && recado && (
        <p
          key={recado.n}
          role="status"
          className="enter-up mb-5 rounded-2xl bg-accent px-4 py-3 text-sm font-bold text-pretty text-accent-foreground"
        >
          {recado.texto}
        </p>
      )}
      {vista.tipo === "detalhe" && <Detalhe a={a} onVista={setVista} acoes={acoes} avisar={confirmar} />}
      {vista.tipo === "operacao" && (
        <FormLancamento
          key={vista.lancamento?.id ?? "nova"}
          investimento={inv}
          lancamento={vista.lancamento}
          hoje={hoje}
          acoes={acoes}
          onPronto={pronto}
          onCancelar={voltar}
        />
      )}
      {vista.tipo === "cotacao" && <FormCotacao avaliacao={a} hoje={hoje} acoes={acoes} onPronto={pronto} onCancelar={voltar} />}
      {vista.tipo === "editar" && <Editar a={a} hoje={hoje} acoes={acoes} onPronto={pronto} onCancelar={voltar} />}
      {vista.tipo === "excluir" && (
        <Excluir
          titulo={titulo}
          onExcluir={async () => {
            await acoes.excluir(inv.id);
            avisar(`${titulo} saiu da sua carteira.`);
            onFechar();
          }}
          onCancelar={voltar}
        />
      )}
    </Drawer>
  );
}

/** botão de apagar: terracota com o texto na cor do fundo (contraste nos dois temas), sem o brilho esmeralda */
function perigo(tamanho: "md" | "lg") {
  return cn(
    "press inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-warn font-bold whitespace-nowrap text-background outline-none select-none hover:opacity-90 focus-visible:ring-3 focus-visible:ring-warn focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:pointer-events-none disabled:opacity-60",
    tamanho === "md" ? "h-11 px-5 text-sm" : "h-12 px-6 text-base sm:h-13",
  );
}

/* ---------- o detalhe ---------- */

function Dado({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <div className="min-w-0">
      <dt className="eyebrow">{rotulo}</dt>
      <dd className="mt-0.5 font-extrabold tracking-tight tnum">{valor}</dd>
      {nota && <dd className="text-xs text-pretty text-muted-foreground">{nota}</dd>}
    </div>
  );
}

function Detalhe({
  a,
  onVista,
  acoes,
  avisar,
}: {
  a: AvaliacaoInvestimento;
  onVista: (v: Vista) => void;
  acoes: AcoesCarteira;
  avisar: (m: string) => void;
}) {
  const inv = a.investimento;
  const cotas = a.modo === "cotas";
  const nomes = NOME_LANCAMENTO[a.modo];
  const operacoes = emOrdem(inv.lancamentos).reverse();
  const cotacoes = [...inv.cotacoes].sort((x, y) => (x.data < y.data ? 1 : -1));
  const rentabilidade = textoDaRentabilidade(inv);
  // o valor de hoje corre pela taxa (sozinho), desde a aplicação ou desde o último saldo
  const correPelaTaxa = !a.encerrado && inv.indexador !== undefined && a.semIndice === null && (a.fonte === "taxa" || a.fonte === "saldo");
  const [apagando, setApagando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function apagarOperacao(l: Lancamento) {
    setErro(null);
    try {
      await acoes.removerLancamento(inv.id, l.id);
      setApagando(null);
      avisar("Operação apagada.");
    } catch (e) {
      if (ehSessaoVencida(e)) return;
      setErro(mensagemDeErro(e));
    }
  }

  async function apagarCotacao(data: string) {
    setErro(null);
    try {
      await acoes.removerCotacao(inv.id, data);
      avisar(cotas ? "Preço apagado." : "Saldo apagado.");
    } catch (e) {
      if (ehSessaoVencida(e)) return;
      setErro(mensagemDeErro(e));
    }
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <p className="eyebrow">{a.encerrado ? "Encerrado" : "Vale hoje"}</p>
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          <p className="text-4xl leading-none font-extrabold tracking-tight">{formatBRL(a.encerrado ? a.resultado : a.valor)}</p>
          {!a.encerrado && <Variacao valor={a.variacao} fracao={a.variacaoPct} />}
        </div>
        <p className="text-sm text-ink-2">
          {a.encerrado ? "É o resultado: o que entrou menos o que saiu, com os proventos." : `Pelo ${textoDaFonte(a)}.`}
        </p>
        {correPelaTaxa && (
          <p className="text-sm text-pretty text-muted-foreground">
            Atualiza sozinho {inv.rendeEm === "corridos" ? "todo dia" : "a cada dia útil"}, pela taxa: não precisa informar o saldo.
          </p>
        )}
      </div>

      {precisaAtualizar(a) && (
        <div className="grid gap-3 rounded-2xl bg-warn-soft p-4 text-warn sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <p className="text-sm font-semibold text-pretty">
            {cotas
              ? "O preço é o da sua última operação. Atualize pra ver quanto rendeu de verdade."
              : a.semIndice
                ? "O índice desse título ainda não entrou na conta. Informe o saldo do extrato pra ver o rendimento."
                : "Sem a taxa nem um saldo, a carteira mostra só o que você aplicou. Informe o saldo do extrato."}
          </p>
          <button type="button" onClick={() => onVista({ tipo: "cotacao" })} className={ctaClasses("secondary", "md")}>
            {cotas ? "Atualizar o preço" : "Informar o saldo"}
          </button>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-2xl border p-4 sm:grid-cols-3">
        {cotas ? (
          <>
            <Dado rotulo="Quantidade" valor={formatarQuantidade(a.posicao.quantidade, inv.classe)} />
            <Dado rotulo="Preço médio" valor={a.posicao.precoMedio === null ? "—" : formatarPreco(a.posicao.precoMedio)} nota="com as taxas" />
            <Dado
              rotulo="Preço usado"
              valor={a.preco === null ? "—" : formatarPreco(a.preco)}
              nota={a.dataDaFonte ? formatarData(a.dataDaFonte) : undefined}
            />
          </>
        ) : (
          <>
            {rentabilidade && (
              <Dado rotulo="Rende" valor={rentabilidade} nota={inv.rendeEm === "corridos" ? undefined : "em dias úteis"} />
            )}
            {inv.vencimento && <Dado rotulo="Vence em" valor={formatarData(inv.vencimento)} />}
            {inv.emissor && <Dado rotulo="Emissor" valor={inv.emissor} />}
          </>
        )}
        <Dado rotulo="Aplicado" valor={formatBRL(a.posicao.aplicado)} nota="o custo do que está lá" />
        <Dado rotulo={cotas ? "Proventos" : "Rendimentos pagos"} valor={formatBRL(a.posicao.proventos)} />
        {a.posicao.realizado !== 0 && <Dado rotulo={cotas ? "Ganho nas vendas" : "Ganho nos resgates"} valor={formatBRL(a.posicao.realizado)} />}
      </dl>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onVista({ tipo: "operacao" })} className={ctaClasses("primary", "md")}>
          <Plus aria-hidden="true" className="size-4" />
          Registrar operação
        </button>
        <button type="button" onClick={() => onVista({ tipo: "cotacao" })} className={ctaClasses("secondary", "md")}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {cotas ? "Atualizar o preço" : "Atualizar o saldo"}
        </button>
        <button type="button" onClick={() => onVista({ tipo: "editar" })} className={ctaClasses("ghost", "md")}>
          <Pencil aria-hidden="true" className="size-4" />
          Editar
        </button>
        <button type="button" onClick={() => onVista({ tipo: "excluir" })} className={cn(ctaClasses("ghost", "md"), "text-warn hover:bg-warn-soft hover:text-warn")}>
          <Trash aria-hidden="true" className="size-4" />
          Excluir
        </button>
      </div>

      {erro && (
        <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-pretty text-warn">
          {erro}
        </p>
      )}

      <section aria-labelledby="operacoes-titulo" className="grid gap-2">
        <h3 id="operacoes-titulo" className="text-base font-extrabold tracking-tight">
          Operações <span className="font-semibold text-muted-foreground">({operacoes.length})</span>
        </h3>
        {operacoes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma operação ainda.</p>
        ) : (
          <ul className="grid divide-y rounded-2xl border">
            {operacoes.map((l) => (
              <li key={l.id} className="grid gap-2 px-3 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="grid min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-bold">{nomes[l.tipo]}</span>
                      <span className="text-xs text-muted-foreground tnum">{formatarData(l.data)}</span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground tnum">
                      {cotas && l.tipo !== "provento"
                        ? `${formatarQuantidade(l.quantidade ?? 0, inv.classe)} × ${formatarPreco(l.preco ?? 0)}${l.custos ? ` + ${formatBRL(l.custos, { centavos: true })} de taxas` : ""}`
                        : l.custos
                          ? `${formatBRL(l.custos, { centavos: true })} de taxas`
                          : ""}
                    </p>
                  </div>
                  <p className={cn("shrink-0 font-extrabold tnum", l.tipo !== "compra" && "text-primary")}>
                    {l.tipo === "compra" ? "" : "+"}
                    {formatBRL(dinheiroDoLancamento(inv.classe, l), { centavos: true })}
                  </p>
                  <div className="-mr-2 flex shrink-0">
                    <IconButton label={`Corrigir ${nomes[l.tipo].toLowerCase()} de ${formatarData(l.data)}`} icon={Pencil} onClick={() => onVista({ tipo: "operacao", lancamento: l })} />
                    <IconButton
                      label={`Apagar ${nomes[l.tipo].toLowerCase()} de ${formatarData(l.data)}`}
                      icon={Trash}
                      onClick={() => setApagando(apagando === l.id ? null : l.id)}
                      aria-expanded={apagando === l.id}
                    />
                  </div>
                </div>
                {apagando === l.id && (
                  <div className="enter-up flex flex-wrap items-center gap-2 rounded-xl bg-warn-soft px-3 py-2">
                    <p className="min-w-0 flex-1 text-sm font-semibold text-warn">Apagar essa operação?</p>
                    <button type="button" onClick={() => setApagando(null)} className={ctaClasses("ghost", "md")}>
                      Não
                    </button>
                    <button
                      type="button"
                      onClick={() => void apagarOperacao(l)}
                      className={perigo("md")}
                    >
                      Apagar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {cotacoes.length > 0 && (
        <details className="details-anim group grid gap-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl font-extrabold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring">
            <span>
              {cotas ? "Preços informados" : "Saldos informados"}{" "}
              <span className="font-semibold text-muted-foreground">({cotacoes.length})</span>
            </span>
          </summary>
          <ul className="mt-2 grid divide-y rounded-2xl border">
            {cotacoes.map((cot) => (
              <li key={cot.data} className="flex items-center gap-3 px-3 py-1.5">
                <span className="flex-1 text-sm tnum">{formatarData(cot.data)}</span>
                <span className="font-bold tnum">{cotas ? formatarPreco(cot.valor) : formatBRL(cot.valor, { centavos: true })}</span>
                <IconButton label={`Apagar ${cotas ? "o preço" : "o saldo"} de ${formatarData(cot.data)}`} icon={Trash} onClick={() => void apagarCotacao(cot.data)} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/* ---------- editar ---------- */

function Editar({
  a,
  hoje,
  acoes,
  onPronto,
  onCancelar,
}: {
  a: AvaliacaoInvestimento;
  hoje: string;
  acoes: AcoesCarteira;
  onPronto: (m: string) => void;
  onCancelar: () => void;
}) {
  const inv = a.investimento;
  const [r, setR] = useState<RascunhoInvestimento>(() => rascunhoDe(inv, hoje));
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const focoPendente = useRef(false);

  useEffect(() => {
    if (!focoPendente.current) return;
    focoPendente.current = false;
    focarPrimeiroErro("editar", erros);
  }, [erros]);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const montado = montarAlteracao(r);
    if (!montado.ok) {
      focoPendente.current = true;
      setErros(montado.erros);
      return;
    }
    setEnviando(true);
    setErroGeral(null);
    try {
      await acoes.alterar(inv.id, montado.valor);
      onPronto("Dados salvos.");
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

  return (
    <form noValidate onSubmit={enviar} className="grid gap-6">
      <FormInvestimento
        prefixo="editar"
        rascunho={r}
        mudar={(parcial) => {
          setR((atual) => ({ ...atual, ...parcial }));
          setErros((e) => {
            const sem = { ...e };
            for (const k of Object.keys(parcial)) delete sem[k];
            return sem;
          });
        }}
        erros={erros}
        hoje={hoje}
        comOperacao={false}
      />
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
            {enviando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </form>
  );
}

/* ---------- excluir ---------- */

function Excluir({ titulo, onExcluir, onCancelar }: { titulo: string; onExcluir: () => Promise<void>; onCancelar: () => void }) {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  return (
    <div className="grid gap-5">
      <p className="text-pretty text-ink-2">
        {titulo} sai da carteira com todas as operações e os preços registrados. Não dá pra desfazer.
      </p>
      {erro && (
        <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-pretty text-warn">
          {erro}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancelar} className={ctaClasses("ghost", "lg")}>
          Cancelar
        </button>
        <button
          type="button"
          disabled={enviando}
          onClick={async () => {
            setEnviando(true);
            setErro(null);
            try {
              await onExcluir();
            } catch (e) {
              if (!ehSessaoVencida(e)) setErro(mensagemDeErro(e));
              setEnviando(false);
            }
          }}
          className={cn(perigo("lg"), "sm:min-w-44")}
        >
          {enviando ? "Excluindo…" : "Excluir investimento"}
        </button>
      </div>
    </div>
  );
}
