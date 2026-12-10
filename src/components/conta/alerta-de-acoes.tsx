"use client";

import { ArrowLeft, BellRing, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ctaClasses } from "@/components/layout/cta-link";
import { NotaLegal } from "@/components/ui/nota-legal";
import { Segmented } from "@/components/ui/segmented";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import type { Objetivo, PeriodoDoPreco } from "@/domain/analise-acao";
import { ApiError, type SessaoApi } from "@/lib/api";
import {
  ehAlertaNaoLiberado,
  excluirAlerta,
  obterAlerta,
  salvarAlerta,
  type VarreduraApi,
  type VisaoDoAlertaApi,
} from "@/lib/api-alertas";
import { formatBRL } from "@/lib/format";
import { consumirEntrada, sair, salvarSessao, useSessao } from "@/lib/sessao";
import { cn } from "@/lib/utils";
import {
  AJUDA_DA_FAIXA,
  NOME_DO_OBJETIVO,
  NOME_DO_PERIODO,
  NOME_DO_VEREDITO,
  errosDaFaixa,
  fraseDaRegua,
  fraseDaVarredura,
  lerNota,
  resumoDaFaixa,
  type ErrosDaFaixa,
} from "./alerta-de-acoes-textos";
import { fraseDeEntrada, mensagemDeErro, useHidratado } from "./comum";
import { PainelEntrar, Texto, Titulo } from "./entrar";

/*
  /conta/alertas — o alerta de ações: a faixa de nota (a mesma da calculadora
  de análise de ações) e, todo dia útil depois do fechamento, um e-mail quando
  alguma ação da B3 ENTRA nela. Quem varre a bolsa e manda o e-mail é a API;
  esta tela só guarda a escolha e mostra a última varredura.

  - Sem sessão: o formulário de entrar, voltando pra cá (é o link do e-mail).
  - Com sessão: GET /alertas/acoes. 401 tira a sessão ("Sua sessão expirou");
    403 PROIBIDO = conta fora da lista dos liberados (por enquanto o alerta é
    só pra quem o dono liberou): a tela diz isso e não mostra o formulário.
    Rede não desloga: oferece tentar de novo.
  - Salvar (PUT) devolve a varredura de novo, já com a faixa nova: a lista
    embaixo troca na hora.
*/

const SESSAO_EXPIROU = "Sua sessão expirou. Entre de novo pra ver seu alerta de ações.";

export function AlertaDeAcoes() {
  const hidratado = useHidratado();
  const sessao = useSessao();
  const toast = useToast();
  const [aviso, setAviso] = useState<string | null>(null);

  // vindo de uma tela de entrar: "Você entrou como …", uma vez só
  useEffect(() => {
    const entrou = consumirEntrada();
    if (entrou) toast.mostrar(fraseDeEntrada({ email: entrou.email, como: entrou.como }), { id: "entrada" });
  }, [toast]);

  function entrouAqui(resposta: SessaoApi): boolean {
    if (!salvarSessao(resposta)) return false;
    setAviso(null);
    toast.mostrar(fraseDeEntrada({ email: resposta.subscriber.email }), { id: "entrada" });
    return true;
  }

  if (!hidratado) return <Esqueleto />;
  if (!sessao) {
    return (
      <PainelEntrar
        titulo="Entre pra ver seu alerta de ações"
        texto="O alerta fica na sua conta: a faixa de nota que você escolheu e as ações que estão nela."
        aviso={aviso}
        retorno={{ caminho: "/conta/alertas" }}
        onEntrou={entrouAqui}
      />
    );
  }
  return (
    <Painel
      key={sessao.accessToken}
      token={sessao.accessToken}
      onSessaoVencida={() => {
        sair();
        setAviso(SESSAO_EXPIROU);
      }}
    />
  );
}

function Esqueleto() {
  return (
    <div aria-hidden="true" className="grid gap-4">
      <div className="skeleton h-10 w-64 max-w-full rounded-xl" />
      <div className="skeleton h-4 w-80 max-w-full rounded-full" />
      <div className="skeleton h-14 w-full rounded-2xl" />
      <div className="skeleton h-14 w-full rounded-2xl" />
    </div>
  );
}

function VoltarPraConta() {
  return (
    <Link
      href="/conta"
      className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full px-1 text-sm font-bold text-ink-2 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      Sua conta
    </Link>
  );
}

/* ---------- com sessão ---------- */

type Carga =
  | { tipo: "carregando" }
  | { tipo: "pronto"; visao: VisaoDoAlertaApi }
  | { tipo: "nao-liberado"; mensagem: string }
  | { tipo: "falhou"; mensagem: string };

function ehSessaoVencida(erro: unknown): boolean {
  return erro instanceof ApiError && erro.status === 401;
}

function Painel({ token, onSessaoVencida }: { token: string; onSessaoVencida: () => void }) {
  const [carga, setCarga] = useState<Carga>({ tipo: "carregando" });
  const [pedido, setPedido] = useState(0);

  useEffect(() => {
    let vivo = true;
    obterAlerta(token).then(
      (visao) => {
        if (vivo) setCarga({ tipo: "pronto", visao });
      },
      (erro: unknown) => {
        if (!vivo) return;
        if (ehSessaoVencida(erro)) onSessaoVencida();
        else if (ehAlertaNaoLiberado(erro)) setCarga({ tipo: "nao-liberado", mensagem: mensagemDeErro(erro) });
        else setCarga({ tipo: "falhou", mensagem: mensagemDeErro(erro) });
      },
    );
    return () => {
      vivo = false;
    };
    // onSessaoVencida muda a cada render do pai; o pedido só depende do token e do "tentar de novo"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, pedido]);

  function recarregar() {
    setCarga({ tipo: "carregando" });
    setPedido((n) => n + 1);
  }

  return (
    <div className="enter-up grid gap-8">
      <div className="grid gap-3">
        <VoltarPraConta />
        <Titulo>Alerta de ações</Titulo>
        <Texto className="sm:text-base">
          Todo dia útil, depois do fechamento da bolsa, o dindin dá a nota da calculadora de análise de ações pra cada
          ação da B3 com mais de R$ 1 milhão negociado por dia. Quando alguma entra na sua faixa, chega um e-mail.
        </Texto>
      </div>

      {carga.tipo === "carregando" && <Esqueleto />}

      {carga.tipo === "nao-liberado" && (
        <p className="rounded-2xl bg-muted px-4 py-3 text-sm font-semibold text-pretty text-ink-2">{carga.mensagem}</p>
      )}

      {carga.tipo === "falhou" && (
        <div className="grid gap-3">
          <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-pretty text-warn">
            {carga.mensagem}
          </p>
          <button type="button" onClick={recarregar} className={cn(ctaClasses("secondary"), "w-fit")}>
            Tentar de novo
          </button>
        </div>
      )}

      {carga.tipo === "pronto" && (
        <>
          <Formulario
            token={token}
            visao={carga.visao}
            onSalvo={(visao) => setCarga({ tipo: "pronto", visao })}
            onExcluido={recarregar}
            onNaoLiberado={(mensagem) => setCarga({ tipo: "nao-liberado", mensagem })}
            onSessaoVencida={onSessaoVencida}
          />
          <UltimaVarredura varredura={carga.visao.varredura} />
          <NotaLegal>
            A nota descreve os números de cada ação (dados da brapi.dev) pelos critérios da calculadora de análise de
            ações. Não é recomendação de compra nem de venda.
          </NotaLegal>
        </>
      )}
    </div>
  );
}

/* ---------- a escolha ---------- */

const OPCOES_DE_OBJETIVO: readonly { value: Objetivo; label: string }[] = [
  { value: "dividendos", label: NOME_DO_OBJETIVO.dividendos },
  { value: "valorizacao", label: NOME_DO_OBJETIVO.valorizacao },
];

const OPCOES_DE_PERIODO: readonly { value: PeriodoDoPreco; label: string }[] = [
  { value: "30d", label: NOME_DO_PERIODO["30d"] },
  { value: "3m", label: NOME_DO_PERIODO["3m"] },
  { value: "1a", label: NOME_DO_PERIODO["1a"] },
];

interface FormularioProps {
  token: string;
  visao: VisaoDoAlertaApi;
  onSalvo: (visao: VisaoDoAlertaApi) => void;
  onExcluido: () => void;
  onNaoLiberado: (mensagem: string) => void;
  onSessaoVencida: () => void;
}

function Formulario({ token, visao, onSalvo, onExcluido, onNaoLiberado, onSessaoVencida }: FormularioProps) {
  const toast = useToast();
  const { alerta } = visao;
  const [notaMinima, setNotaMinima] = useState(String(alerta.notaMinima));
  const [notaMaxima, setNotaMaxima] = useState(String(alerta.notaMaxima));
  const [objetivo, setObjetivo] = useState<Objetivo>(alerta.objetivo);
  const [periodo, setPeriodo] = useState<PeriodoDoPreco>(alerta.periodo);
  const [ativo, setAtivo] = useState(alerta.ativo);
  const [erros, setErros] = useState<ErrosDaFaixa>({});
  const [geral, setGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<"salvar" | "excluir" | null>(null);
  const enviandoRef = useRef(false);
  const minimaRef = useRef<HTMLInputElement>(null);
  const maximaRef = useRef<HTMLInputElement>(null);

  function falhou(erro: unknown, campos = true) {
    if (ehSessaoVencida(erro)) return onSessaoVencida();
    if (ehAlertaNaoLiberado(erro)) return onNaoLiberado(mensagemDeErro(erro));
    const detalhes = erro instanceof ApiError && erro.code === "VALIDACAO" ? erro.details : undefined;
    const porCampo: ErrosDaFaixa = {};
    if (campos && detalhes?.notaMinima) porCampo.notaMinima = detalhes.notaMinima;
    if (campos && detalhes?.notaMaxima) porCampo.notaMaxima = detalhes.notaMaxima;
    if (porCampo.notaMinima || porCampo.notaMaxima) {
      setErros(porCampo);
      (porCampo.notaMinima ? minimaRef : maximaRef).current?.focus();
      return;
    }
    setGeral(mensagemDeErro(erro));
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviandoRef.current) return;
    const locais = errosDaFaixa({ notaMinima, notaMaxima });
    setErros(locais);
    setGeral(null);
    if (locais.notaMinima || locais.notaMaxima) {
      (locais.notaMinima ? minimaRef : maximaRef).current?.focus();
      return;
    }

    enviandoRef.current = true;
    setEnviando("salvar");
    try {
      const escolha = { notaMinima: lerNota(notaMinima)!, notaMaxima: lerNota(notaMaxima)!, objetivo, periodo, ativo };
      const nova = await salvarAlerta(token, escolha);
      onSalvo(nova);
      toast.mostrar(
        nova.alerta.ativo
          ? `Alerta salvo: ${resumoDaFaixa(nova.alerta)}.`
          : "Alerta salvo, mas desligado: nenhum e-mail sai até você ligar de novo.",
      );
    } catch (erro) {
      falhou(erro);
    } finally {
      enviandoRef.current = false;
      setEnviando(null);
    }
  }

  async function excluir() {
    if (enviandoRef.current) return;
    enviandoRef.current = true;
    setEnviando("excluir");
    setGeral(null);
    try {
      await excluirAlerta(token);
      toast.mostrar("Alerta excluído. Nenhum e-mail de ações sai mais pra você.");
      onExcluido();
    } catch (erro) {
      falhou(erro, false);
    } finally {
      enviandoRef.current = false;
      setEnviando(null);
    }
  }

  const ocupado = enviando !== null;

  return (
    <form noValidate onSubmit={(e) => void salvar(e)} aria-labelledby="alerta-faixa" className="grid gap-6">
      <h2 id="alerta-faixa" className="eyebrow">
        Sua faixa
      </h2>

      <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
        <CampoDaNota
          id="alerta-nota-minima"
          label="Nota mínima"
          valor={notaMinima}
          erro={erros.notaMinima}
          inputRef={minimaRef}
          onChange={(v) => {
            setNotaMinima(v);
            if (erros.notaMinima) setErros((e) => ({ ...e, notaMinima: undefined }));
          }}
        />
        <CampoDaNota
          id="alerta-nota-maxima"
          label="Nota máxima"
          valor={notaMaxima}
          erro={erros.notaMaxima}
          inputRef={maximaRef}
          onChange={(v) => {
            setNotaMaxima(v);
            if (erros.notaMaxima) setErros((e) => ({ ...e, notaMaxima: undefined }));
          }}
        />
      </div>
      <p className="-mt-2 text-sm text-pretty text-ink-2">
        {AJUDA_DA_FAIXA}
      </p>

      <div className="grid gap-2">
        <p aria-hidden="true" className="eyebrow">
          Foco da nota
        </p>
        <Segmented<Objetivo>
          name="alerta-objetivo"
          label="Foco da nota"
          options={OPCOES_DE_OBJETIVO}
          value={objetivo}
          onChange={setObjetivo}
          size="sm"
          className="w-full sm:w-96"
        />
      </div>

      <div className="grid gap-2">
        <p aria-hidden="true" className="eyebrow">
          Período da mínima e da máxima
        </p>
        <Segmented<PeriodoDoPreco>
          name="alerta-periodo"
          label="Período da mínima e da máxima"
          options={OPCOES_DE_PERIODO}
          value={periodo}
          onChange={setPeriodo}
          size="sm"
          className="w-full sm:w-96"
        />
      </div>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-bold">
        {/* checkbox nativo (teclado e leitor de tela de graça), desenhado com os tokens */}
        <span className="relative flex size-5 shrink-0">
          <input
            type="checkbox"
            checked={ativo}
            onChange={(e) => setAtivo(e.target.checked)}
            className="peer size-5 cursor-pointer appearance-none rounded-md border-2 border-input bg-card outline-none checked:border-primary checked:bg-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="pointer-events-none absolute inset-0.5 size-4 text-primary-foreground opacity-0 peer-checked:opacity-100"
          />
        </span>
        Mandar e-mail quando uma ação entrar na faixa
      </label>

      {geral && (
        <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-pretty text-warn">
          {geral}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          aria-disabled={ocupado || undefined}
          className={cn(ctaClasses("primary", "lg"), ocupado && "opacity-70")}
        >
          <BellRing aria-hidden="true" className="size-4" />
          {enviando === "salvar" ? "Salvando…" : alerta.salvo ? "Salvar alerta" : "Criar alerta"}
        </button>
        {alerta.salvo && (
          <button
            type="button"
            onClick={() => void excluir()}
            aria-disabled={ocupado || undefined}
            className={cn(ctaClasses("ghost"), "px-3 text-warn hover:bg-warn-soft hover:text-warn", ocupado && "opacity-70")}
          >
            {enviando === "excluir" ? "Excluindo…" : "Excluir alerta"}
          </button>
        )}
      </div>
      {!alerta.salvo && (
        <p className="-mt-3 text-sm text-pretty text-ink-2">Você ainda não criou o alerta: estes são os valores sugeridos.</p>
      )}
    </form>
  );
}

interface CampoDaNotaProps {
  id: string;
  label: string;
  valor: string;
  erro: string | undefined;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (valor: string) => void;
}

function CampoDaNota({ id, label, valor, erro, inputRef, onChange }: CampoDaNotaProps) {
  return (
    <div className="grid gap-2">
      <TextField
        ref={inputRef}
        id={id}
        label={label}
        value={valor}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
        inputMode="numeric"
        suffix="de 100"
        numeric
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
      />
      {erro && (
        <p id={`${id}-erro`} className="text-sm font-semibold text-pretty text-warn">
          {erro}
        </p>
      )}
    </div>
  );
}

/* ---------- a última varredura ---------- */

function UltimaVarredura({ varredura }: { varredura: VarreduraApi | null }) {
  if (!varredura) {
    return (
      <section aria-labelledby="alerta-hoje" className="grid gap-2 border-t pt-6">
        <h2 id="alerta-hoje" className="eyebrow">
          Na faixa agora
        </h2>
        <p className="text-sm text-pretty text-ink-2">
          A bolsa ainda não foi varrida. A primeira varredura roda no próximo dia útil, depois do fechamento.
        </p>
      </section>
    );
  }

  const regua = fraseDaRegua(varredura);
  return (
    <section aria-labelledby="alerta-hoje" className="grid gap-3 border-t pt-6">
      <h2 id="alerta-hoje" className="eyebrow">
        Na faixa agora
      </h2>
      <p className="text-sm text-pretty text-ink-2">
        {fraseDaVarredura(varredura)} {regua}
      </p>
      {varredura.naFaixa.length > 0 && (
        <ul className="grid divide-y rounded-2xl border bg-card">
          {varredura.naFaixa.map((acao) => (
            <li key={acao.codigo} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="font-extrabold tracking-tight">{acao.codigo}</p>
                {acao.nome && <p className="truncate text-sm text-ink-2">{acao.nome}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-extrabold tabular-nums">
                  {acao.nota} <span className="text-sm font-semibold text-ink-2">de 100</span>
                </p>
                <p className="text-sm text-ink-2">
                  {NOME_DO_VEREDITO[acao.veredito]} · {formatBRL(acao.preco, { centavos: true })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm text-pretty text-ink-2">
        Quer ver o porquê de uma nota?{" "}
        <Link
          href="/calculadoras/analise-de-acoes"
          className="font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Abra a calculadora
        </Link>{" "}
        e busque pelo código.
      </p>
    </section>
  );
}
