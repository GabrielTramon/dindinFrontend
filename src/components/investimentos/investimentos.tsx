"use client";

import { ChartArea, ChartColumn, Layers, Plus, Search, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fraseDeEntrada, useHidratado } from "@/components/conta/comum";
import { PainelEntrar } from "@/components/conta/entrar";
import { ctaClasses } from "@/components/layout/cta-link";
import { staggerStyle } from "@/components/motion/stagger";
import { NotaLegal } from "@/components/ui/nota-legal";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import {
  CATALOGO_CLASSES,
  NOME_INDEXADOR,
  evolucaoDaCarteira,
  resumoDaCarteira,
  type ClasseInvestimento,
} from "@/domain";
import type { SessaoApi } from "@/lib/api";
import { consumirEntrada, sair, salvarSessao, useSessao, type Sessao } from "@/lib/sessao";
import { cn } from "@/lib/utils";
import { BalancoDoPeriodo } from "./balanco-do-periodo";
import { BarraDeFiltros } from "./barra-filtros";
import { DrawerAdicionar, fraseDeAdicionado } from "./drawer-adicionar";
import { DrawerInvestimento } from "./drawer-investimento";
import {
  OPCOES_DE_ORDEM,
  alternarTipo,
  coresDosTipos,
  filtrarPorTipos,
  janelaDoPeriodo,
  nomesDosTipos,
  textoDoPeriodo,
  tiposDaCarteira,
  type OrdemDaLista,
  type Periodo,
} from "./filtros";
import { GraficoAlocacao } from "./grafico-alocacao";
import { GraficoEvolucao } from "./grafico-evolucao";
import { GraficoMensal } from "./grafico-mensal";
import { IconeClasse } from "./icone-classe";
import { ListaInvestimentos, precisaAtualizar } from "./lista-investimentos";
import { RendeuNoPeriodo } from "./rendeu-no-periodo";
import { ResumoDaCarteira } from "./resumo-carteira";
import { useCarteira, useHoje } from "./usar-carteira";

/*
  /investimentos — a carteira de investimentos. Só com conta (decisão do dono,
  26/11/2026): os dados moram na API, ligados à conta, pra pessoa ver de
  qualquer aparelho. O plano continua no navegador e sem cadastro.

  - Sem sessão: o formulário de entrar de sempre (PainelEntrar), voltando pra
    cá; criar conta e o link do e-mail também voltam pra cá (retorno).
  - Com sessão: GET /investimentos. 401 em qualquer pedido tira a sessão e
    volta pro formulário com "Sua sessão expirou"; rede não desloga ninguém
    (a tela oferece tentar de novo).
  - Sem nenhum investimento: o estado vazio, com o atalho de cada tipo.
  - Com: o patrimônio, a divisão, o mês a mês e a lista. Os números saem do
    domínio (carteira.ts), recalculados a cada resposta do servidor.
*/

const SESSAO_EXPIROU = "Sua sessão expirou. Entre de novo pra ver seus investimentos.";

export function Investimentos() {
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
  if (!sessao) return <Portao aviso={aviso} onEntrou={entrouAqui} />;
  return (
    <Carteira
      key={sessao.accessToken}
      sessao={sessao}
      onSessaoVencida={() => {
        sair();
        setAviso(SESSAO_EXPIROU);
      }}
    />
  );
}

/* ---------- sem conta ---------- */

const O_QUE_TEM = [
  { icone: ChartArea, titulo: "Quanto tudo vale", texto: "O patrimônio, o que você aplicou e o ganho de tudo junto." },
  { icone: Layers, titulo: "Como está dividido", texto: "Ações, fundos imobiliários, Tesouro, CDB, cripto, previdência…" },
  { icone: ChartColumn, titulo: "Mês a mês", texto: "A evolução da carteira, os aportes e os proventos de cada mês." },
  { icone: ShieldCheck, titulo: "Na sua conta", texto: "Guardado com segurança, pra ver de qualquer aparelho." },
] as const;

function Portao({ aviso, onEntrou }: { aviso: string | null; onEntrou: (s: SessaoApi) => boolean }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-14">
      <div className="max-w-xl">
        <PainelEntrar
          titulo="Entre pra ver seus investimentos"
          texto="A carteira de investimentos fica na sua conta. Entre, ou crie uma de graça, e registre o que você já tem."
          aviso={aviso}
          retorno={{ caminho: "/investimentos" }}
          onEntrou={onEntrou}
        />
      </div>
      <aside aria-labelledby="o-que-tem" className="surface-hero grid gap-5 rounded-3xl border p-6">
        <h2 id="o-que-tem" className="text-xl font-extrabold tracking-tight">
          O que você vê aqui
        </h2>
        <ul className="grid gap-4">
          {O_QUE_TEM.map(({ icone: Icone, titulo, texto }, i) => (
            <li key={titulo} className="rise-in flex gap-3" style={staggerStyle(i + 1)}>
              <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icone className="size-5" />
              </span>
              <span className="grid">
                <span className="font-bold">{titulo}</span>
                <span className="text-sm text-pretty text-ink-2">{texto}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="border-t pt-4 text-xs text-pretty text-muted-foreground">
          O dindin não recomenda investimentos: ele organiza os seus, com os números que você informa.
        </p>
      </aside>
    </div>
  );
}

/* ---------- carregando, erro, vazio ---------- */

function Esqueleto() {
  return (
    <div aria-hidden="true" className="grid gap-6">
      <div className="grid gap-3">
        <div className="skeleton h-4 w-28 rounded-full" />
        <div className="skeleton h-10 w-64 max-w-full rounded-xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="skeleton h-64 rounded-3xl" />
        <div className="skeleton h-64 rounded-3xl" />
      </div>
      <div className="skeleton h-80 rounded-3xl" />
    </div>
  );
}

function ErroAoCarregar({ mensagem, onTentar }: { mensagem: string; onTentar: () => void }) {
  return (
    <div role="alert" className="grid max-w-xl gap-4">
      <h1 className="text-3xl font-extrabold tracking-tight">Não deu pra carregar sua carteira</h1>
      <p className="text-pretty text-ink-2">{mensagem}</p>
      <button type="button" onClick={onTentar} className={cn(ctaClasses("primary", "lg"), "justify-self-start")}>
        Tentar de novo
      </button>
    </div>
  );
}

function Vazia({ onAdicionar }: { onAdicionar: (classe: ClasseInvestimento | null) => void }) {
  return (
    <section aria-labelledby="carteira-vazia" className="surface-hero grid gap-8 rounded-3xl border p-6 sm:p-10">
      <div className="grid max-w-2xl gap-3">
        <p className="eyebrow">Investimentos</p>
        <h1 id="carteira-vazia" className="rise-in text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
          Sua carteira, num lugar só
        </h1>
        <p className="rise-in text-lg text-pretty text-ink-2" style={staggerStyle(1)}>
          Registre o que você já tem e veja quanto tudo vale, quanto rendeu e como está dividido. Cada compra, venda e
          provento entra na conta.
        </p>
      </div>
      <button
        type="button"
        onClick={() => onAdicionar(null)}
        className={cn(ctaClasses("primary", "lg"), "rise-in justify-self-start")}
        style={staggerStyle(2)}
      >
        <Plus aria-hidden="true" className="size-5" />
        Adicionar o primeiro investimento
      </button>
      <div className="grid gap-3 border-t pt-6">
        <p className="eyebrow">Ou comece por um tipo</p>
        <ul className="flex flex-wrap gap-2">
          {CATALOGO_CLASSES.map((c, i) => (
            <li key={c.slug} className="rise-in" style={staggerStyle(Math.min(i + 3, 12))}>
              <button
                type="button"
                onClick={() => onAdicionar(c.slug)}
                className="press inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-bold text-ink-2 outline-none hover:border-border-strong hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <IconeClasse classe={c.slug} className="size-4 text-primary" />
                {c.nome}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------- a carteira ---------- */

/** o período de quem chega: o mesmo de antes dos filtros */
const PERIODO_PADRAO: Periodo = "12m";

function Carteira({ sessao, onSessaoVencida }: { sessao: Sessao; onSessaoVencida: () => void }) {
  const hoje = useHoje();
  const toast = useToast();
  const { estado, recarregar, acoes, indices, indicesProntos } = useCarteira(sessao, onSessaoVencida);
  const [adicionar, setAdicionar] = useState<{ aberto: boolean; classe: ClasseInvestimento | null }>({ aberto: false, classe: null });
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState<Periodo>(PERIODO_PADRAO);
  const [marcados, setMarcados] = useState<ReadonlySet<ClasseInvestimento>>(() => new Set());
  const [ordem, setOrdem] = useState<OrdemDaLista>("valor");
  const [busca, setBusca] = useState("");

  const investimentos = useMemo(() => (estado.tipo === "pronta" ? estado.investimentos : []), [estado]);
  /** a carteira inteira: os avisos, as cores da pizza e a % de cada tipo saem dela, com ou sem filtro */
  const total = useMemo(() => resumoDaCarteira(investimentos, hoje, indices), [investimentos, hoje, indices]);
  const tipos = useMemo(() => tiposDaCarteira(investimentos, total.porClasse), [investimentos, total]);
  const cores = useMemo(() => coresDosTipos(total.porClasse), [total]);
  // um tipo marcado que sumiu da carteira (o último dele foi excluído) sai do filtro
  const filtro = useMemo(() => new Set([...marcados].filter((t) => tipos.includes(t))), [marcados, tipos]);
  const filtrados = useMemo(() => filtrarPorTipos(investimentos, filtro), [investimentos, filtro]);
  const resumo = useMemo(
    () => (filtro.size === 0 ? total : resumoDaCarteira(filtrados, hoje, indices)),
    [filtro, total, filtrados, hoje, indices],
  );
  const evolucao = useMemo(() => evolucaoDaCarteira(filtrados, hoje, indices), [filtrados, hoje, indices]);
  const janela = useMemo(() => janelaDoPeriodo(evolucao, periodo, hoje), [evolucao, periodo, hoje]);
  const periodoPorExtenso = textoDoPeriodo(periodo, hoje);
  const tiposNoFiltro = tipos.filter((t) => filtro.has(t));
  // enquanto os índices chegam, a renda fixa pós-fixada ainda não tem o valor certo: o aviso espera
  const semIndice = indicesProntos ? total.semIndice : [];
  const aberto = abertoId === null ? null : (total.avaliacoes.find((a) => a.investimento.id === abertoId) ?? null);
  // sem preço/saldo de hoje — quem só está esperando o índice tem o aviso próprio
  const semPreco = total.avaliacoes.filter((a) => precisaAtualizar(a) && a.semIndice === null).length;
  const filtrando = filtro.size > 0 || periodo !== PERIODO_PADRAO;

  const abrirAdicionar = (classe: ClasseInvestimento | null) => setAdicionar({ aberto: true, classe });

  /* As gavetas ficam SEMPRE no mesmo lugar da árvore: o primeiro investimento
     troca o estado vazio pela carteira, e uma gaveta dentro do ramo seria
     desmontada no meio, sem a animação de fechar. */
  return (
    <>
      {estado.tipo === "carregando" ? (
        <Esqueleto />
      ) : estado.tipo === "erro" ? (
        <ErroAoCarregar mensagem={estado.mensagem} onTentar={recarregar} />
      ) : investimentos.length === 0 ? (
        <Vazia onAdicionar={abrirAdicionar} />
      ) : (
        painel()
      )}
      <DrawerAdicionar
        aberto={adicionar.aberto}
        onAbertoChange={(aberto) => setAdicionar((a) => ({ ...a, aberto }))}
        classeInicial={adicionar.classe}
        hoje={hoje}
        criar={acoes.criar}
        onCriado={(inv) => {
          setAdicionar((a) => ({ ...a, aberto: false }));
          toast.mostrar(fraseDeAdicionado(inv));
        }}
      />
      <DrawerInvestimento avaliacao={aberto} onFechar={() => setAbertoId(null)} hoje={hoje} acoes={acoes} avisar={(m) => toast.mostrar(m)} />
    </>
  );

  /** a carteira com investimentos — uma função que devolve JSX (não um componente: um tipo novo a cada render remontaria tudo) */
  function painel() {
    return (
      <div className="grid gap-8 sm:gap-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid gap-2">
            <p className="eyebrow">Investimentos</p>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Sua carteira</h1>
          </div>
          <button type="button" onClick={() => abrirAdicionar(null)} className={ctaClasses("primary", "lg")}>
            <Plus aria-hidden="true" className="size-5" />
            Adicionar investimento
          </button>
        </header>

        {(semPreco > 0 || semIndice.length > 0) && (
          <div className="grid gap-2 rounded-2xl border border-warn/25 bg-warn-soft px-4 py-3 text-sm text-pretty text-warn">
            {semPreco > 0 && (
              <p>
                <strong className="font-bold">
                  {semPreco === 1 ? "1 investimento está" : `${semPreco} investimentos estão`} sem preço ou saldo de hoje.
                </strong>{" "}
                A carteira usa o preço da última operação (ou o valor aplicado). Abra e atualize pra ver o ganho de verdade.
              </p>
            )}
            {semIndice.length > 0 && (
              <p>
                Não deu pra buscar {semIndice.length === 1 ? "o índice" : "os índices"} ({semIndice.map((i) => NOME_INDEXADOR[i]).join(", ")})
                agora: esses títulos aparecem pelo saldo que você informou (ou pelo aplicado). Tente de novo mais tarde.
              </p>
            )}
          </div>
        )}

        <BarraDeFiltros
          hoje={hoje}
          tipos={tipos}
          marcados={filtro}
          cores={cores}
          onAlternarTipo={(tipo) => setMarcados((m) => alternarTipo(m, tipo, tipos))}
          onTodosOsTipos={() => setMarcados(new Set())}
          periodo={periodo}
          onPeriodo={setPeriodo}
          mostrarPeriodo={evolucao.length >= 2}
          onLimpar={
            filtrando
              ? () => {
                  setMarcados(new Set());
                  setPeriodo(PERIODO_PADRAO);
                }
              : undefined
          }
        />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ResumoDaCarteira
            resumo={resumo}
            meses={janela.meses}
            proventos={{ valor: janela.proventos, periodo: periodoPorExtenso }}
            recorte={
              filtro.size > 0
                ? { tipos: nomesDosTipos(tiposNoFiltro), fracao: total.patrimonio > 0 ? resumo.patrimonio / total.patrimonio : 0 }
                : null
            }
          />
          <section aria-labelledby="divisao-titulo" className="grid content-start gap-4 rounded-3xl border bg-card p-5 sm:p-6">
            <div className="grid gap-0.5">
              <h2 id="divisao-titulo" className="text-xl font-extrabold tracking-tight">
                Onde está seu dinheiro
              </h2>
              <p className="text-sm text-pretty text-muted-foreground">
                {filtro.size > 0 ? `Hoje, dentro de ${nomesDosTipos(tiposNoFiltro)}.` : "Hoje, quanto de tudo está em cada parte."}
              </p>
            </div>
            {resumo.patrimonio > 0 ? (
              <GraficoAlocacao resumo={resumo} cores={cores} umTipoSo={resumo.porClasse.length === 1} onAbrir={setAbertoId} />
            ) : (
              <p className="text-sm text-muted-foreground">Quando algum investimento tiver valor, a divisão aparece aqui.</p>
            )}
          </section>
        </div>

        <BalancoDoPeriodo investimentos={filtrados} evolucao={evolucao} indices={indices} hoje={hoje} onAbrir={setAbertoId} />

        {evolucao.length >= 2 && janela.meses.length > 0 && (
          <section aria-labelledby="mes-a-mes" className="grid gap-4">
            <h2 id="mes-a-mes" className="text-2xl font-extrabold tracking-tight">
              Mês a mês
            </h2>
            <RendeuNoPeriodo janela={janela} periodo={periodoPorExtenso} />
            <div className="grid gap-6">
              <article className="grid content-start gap-1 rounded-3xl border bg-card p-5 sm:p-6">
                <h3 className="text-lg font-extrabold tracking-tight">Evolução do patrimônio</h3>
                <p className="text-sm text-pretty text-muted-foreground">Quanto a carteira valia no fim de cada mês, e quanto estava aplicado.</p>
                <GraficoEvolucao meses={janela.meses} className="mt-3" />
              </article>
              <div className="grid gap-6 md:grid-cols-2">
                <article className="grid content-start gap-1 rounded-3xl border bg-card p-5 sm:p-6">
                  <h3 className="text-lg font-extrabold tracking-tight">Aportes</h3>
                  <p className="mb-2 text-sm text-pretty text-muted-foreground">O dinheiro que entrou em cada mês.</p>
                  <GraficoMensal meses={janela.meses} campo="aportes" nome="aportes" vazio="Nenhum aporte nesse período." />
                </article>
                <article className="grid content-start gap-1 rounded-3xl border bg-card p-5 sm:p-6">
                  <h3 className="text-lg font-extrabold tracking-tight">Proventos</h3>
                  <p className="mb-2 text-sm text-pretty text-muted-foreground">Dividendos, juros e rendimentos que caíram na conta.</p>
                  <GraficoMensal
                    meses={janela.meses}
                    campo="proventos"
                    nome="proventos"
                    vazio="Nenhum provento nesse período. Quando receber, registre no investimento."
                  />
                </article>
              </div>
            </div>
          </section>
        )}

        <section aria-labelledby="seus-investimentos" className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="seus-investimentos" className="text-2xl font-extrabold tracking-tight">
              Seus investimentos
            </h2>
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <label className="relative flex min-w-0 basis-full sm:w-64 sm:basis-auto">
                <span className="sr-only">Buscar investimento</span>
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por nome ou código"
                  autoComplete="off"
                  enterKeyHint="search"
                  className="h-12 w-full min-w-0 rounded-full border border-input bg-card pr-4 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:text-sm"
                />
              </label>
              <Segmented name="ordem" label="Ordenar a lista por" options={OPCOES_DE_ORDEM} value={ordem} onChange={setOrdem} size="sm" />
            </div>
          </div>
          <ListaInvestimentos
            resumo={resumo}
            patrimonioTotal={total.patrimonio}
            ordem={ordem}
            busca={busca}
            onLimparBusca={() => setBusca("")}
            onAbrir={setAbertoId}
          />
        </section>

        <NotaLegal>
          Os valores são brutos, antes do imposto, e usam os preços e saldos que você informa; a renda fixa com taxa é
          calculada pela taxa contratada, não a preço de mercado. O dindin não recomenda investimentos: ele organiza os seus.
        </NotaLegal>
      </div>
    );
  }
}
