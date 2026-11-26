"use client";

import { CircleCheck, Flag, Ticket, TrendingUp } from "lucide-react";
import { IconeCategoria } from "@/components/categorias/icone-categoria";
import { ctaClasses } from "@/components/layout/cta-link";
import { CountUp } from "@/components/motion/count-up";
import type { AlvoResposta, CartaoMeta, Marco, RespostaCorte, RespostaPlano, Ritmo, TempoResposta } from "@/domain";
import { formatBRL, formatMeses } from "@/lib/format";
import { cn } from "@/lib/utils";
import { abrirDetalhes } from "./detalhes-plano";
import { Jornada, ProgressoDaMeta } from "./jornada";
import { ListaNumerada } from "./lista-numerada";
import { RitmoSegmentado } from "./ritmo-segmentado";

/*
  A resposta: o cartão do topo, a única coisa que a pessoa precisa ler. Três
  zonas, separadas por um fio: QUANTO (o número grande, a % do que sobra e o
  que fica livre), ATÉ QUANDO (o caminho passo a passo, com nome em cada prazo
  e a barra da meta no passo dela) e o RITMO. O que ajusta e o que explica
  fica nas abas ao lado (Dividir · Simular · Detalhes).

  As frases vêm prontas de `respostaDoPlano` (domínio): aqui só se desenha.
  Os números contam do valor anterior pro novo ao trocar ritmo ou % (CountUp
  guarda o último valor por instância; parado em reduced-motion).
*/

/** estável (nível de módulo): o CountUp tem `format` nas dependências; nunca menos de 1 ("por agora" no primeiro quadro) */
const formatarMeses = (n: number) => formatMeses(Math.max(1, n));

const LINK =
  "inline-flex min-h-11 items-center rounded-md text-sm font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";

/** o fio que separa as zonas do cartão */
const ZONA = "mt-5 border-t border-border/60 pt-5";

interface RespostaProps {
  resposta: RespostaPlano;
  onEscolherRitmo: (ritmo: Ritmo) => void;
  /** false quando a barra da meta já mostra o valor dela (degrau 4: o alvo do passo É a meta) */
  mostrarAlvo?: boolean;
  /** o caminho inteiro (`caminhoDoPlano().marcos`): com um passo pendente, é o "até quando" do cartão */
  marcos: Marco[];
  /** a meta à vista (já tem / alvo / %), com a mesma projeção do caminho; null sem meta */
  meta: CartaoMeta | null;
}

export function Resposta({ resposta, onEscolherRitmo, mostrarAlvo = true, marcos, meta }: RespostaProps) {
  const acao = resposta.acaoSugerida;
  // com algum passo pela frente, o tempo é o caminho (um prazo com nome por passo);
  // tudo feito (ou guardar sem meta), a linha de sempre: "em 1 ano, R$ X guardados", "Meta já garantida"
  const usaJornada = marcos.some((m) => m.estado !== "feito");
  // os tempos que pedem uma frase (e às vezes uma ação) embaixo do caminho
  const especial =
    resposta.tempo.tipo === "sem-prazo" || resposta.tempo.tipo === "parado" || resposta.tempo.tipo === "pronta"
      ? resposta.tempo
      : null;

  return (
    <section aria-labelledby="resposta-objetivo" className="surface-hero rounded-3xl border border-border/70 p-5 sm:p-7">
      <p className="eyebrow">{resposta.eyebrow}</p>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <h1 id="resposta-objetivo" className="min-w-0 text-2xl font-extrabold tracking-tight">
          {resposta.objetivo}
        </h1>
        <button type="button" className={cn(LINK, "-my-2 shrink-0")} onClick={() => abrirDetalhes("porque")}>
          Por quê?
        </button>
      </div>

      {mostrarAlvo && resposta.alvo && <Alvo alvo={resposta.alvo} />}

      <dl className="mt-4">
        <dt className="sr-only">Por mês</dt>
        <dd className="flex items-baseline gap-1.5">
          <span className="number-glow text-5xl font-extrabold tracking-tighter text-primary tnum sm:text-6xl">
            <CountUp value={resposta.valorMes} />
          </span>
          <span className="text-lg font-bold text-ink-2">/mês</span>
        </dd>
        <dd className="mt-1.5 text-sm font-bold text-foreground tnum">{resposta.pctTexto}</dd>
        <dd className="mt-0.5 text-sm text-ink-2 tnum">{resposta.fecho}</dd>
        {resposta.vale && (
          <dd className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-accent/70 px-3 py-1 text-sm font-bold text-primary ring-1 ring-primary/15 tnum">
            <Ticket aria-hidden="true" className="size-4 shrink-0" />
            {resposta.vale}
          </dd>
        )}
      </dl>

      <div className={ZONA}>
        {usaJornada ? (
          <Jornada marcos={marcos} meta={meta} />
        ) : (
          <dl>
            <dt className="sr-only">Por quanto tempo</dt>
            <Tempo tempo={resposta.tempo} />
            {meta && (
              <dd className="mt-3">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <span className="flex size-6 items-center justify-center rounded-full bg-accent text-primary">
                    <IconeCategoria icone={meta.icone} className="size-3.5" />
                  </span>
                  {meta.nome}
                </p>
                <ProgressoDaMeta meta={meta} className="mt-2" />
              </dd>
            )}
          </dl>
        )}

        {resposta.rendimentoAdianta !== undefined && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-sm font-bold text-primary dark:bg-primary/15">
            <TrendingUp aria-hidden="true" className="size-4 shrink-0" />
            Com o rendimento, chega {formatMeses(resposta.rendimentoAdianta)} antes
          </p>
        )}
        {resposta.depois && <p className="mt-2 text-sm text-ink-2">{resposta.depois}</p>}
        {resposta.decimo && <p className="mt-2 text-sm text-ink-2">{resposta.decimo}</p>}

        {especial && (
          <div className="mt-3 space-y-2">
            <p className="text-sm text-ink-2">{especial.frase}</p>
            {acao && (
              <button type="button" className={ctaClasses("secondary")} onClick={() => onEscolherRitmo(acao.ritmo)}>
                {acao.rotulo}
              </button>
            )}
            {especial.tipo === "sem-prazo" && especial.verDetalhes && (
              <button type="button" className={LINK} onClick={() => abrirDetalhes("dividas")}>
                {especial.verDetalhes.rotulo}
              </button>
            )}
          </div>
        )}
      </div>

      <RitmoSegmentado className={ZONA} resposta={resposta} onEscolher={onEscolherRitmo} />
    </section>
  );
}

/**
 * "Total R$ 1.500" — até onde o passo de agora vai. Pílula clara sobre o
 * cartão; o "faltam R$ X" fica do lado, fora dela, e desce inteiro quando
 * não cabe (dentro da pílula ele quebrava com um "·" solto no começo).
 */
function Alvo({ alvo }: { alvo: AlvoResposta }) {
  return (
    <div className="mt-3">
      <p className="sr-only">{alvo.rotuloSr}</p>
      <div aria-hidden="true" className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="inline-flex h-8 items-center gap-2 rounded-full bg-accent/70 px-3 text-sm whitespace-nowrap ring-1 ring-primary/15 dark:bg-accent/60">
          <Flag className="size-3.5 shrink-0 text-primary" />
          <span className="font-bold text-ink-2">{alvo.rotulo}</span>
          <span className="font-extrabold text-foreground tnum">{formatBRL(alvo.valor)}</span>
        </span>
        {alvo.detalhe && <span className="text-sm font-bold text-ink-2 tnum">{alvo.detalhe}</span>}
      </div>
    </div>
  );
}

function Tempo({ tempo }: { tempo: TempoResposta }) {
  switch (tempo.tipo) {
    case "prazo":
      return (
        <dd className="text-lg font-bold">
          <span className="sr-only">{tempo.rotuloSr}</span>
          <span aria-hidden="true">
            por <CountUp value={tempo.meses} format={formatarMeses} className="tnum" />
            <span className="font-normal text-ink-2"> · até {tempo.mes}</span>
          </span>
        </dd>
      );
    case "ano":
      return (
        <dd className="text-lg font-bold">
          <span className="sr-only">{tempo.rotuloSr}</span>
          <span aria-hidden="true" className="tnum">
            {tempo.texto}
          </span>
        </dd>
      );
    case "pronta":
      return (
        <dd className="inline-flex items-center gap-1.5 text-lg font-bold text-primary">
          <span className="sr-only">{tempo.rotuloSr}</span>
          <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
          <span aria-hidden="true">{tempo.texto}</span>
        </dd>
      );
    case "sem-prazo":
    case "parado":
      return (
        <dd className="text-lg font-bold text-warn">
          <span className="sr-only">{tempo.rotuloSr}</span>
          <span aria-hidden="true">{tempo.texto}</span>
        </dd>
      );
  }
}

/*
  Modo corte: a conta não fecha, então o cartão vira warn e a resposta é quanto
  cortar. Sem ritmo, sem caminho, sem divisor. Embaixo, "Por onde começar" com
  as duas primeiras ideias; as outras ficam nos detalhes.
*/
export function RespostaDeCorte({ resposta }: { resposta: RespostaCorte }) {
  return (
    <div className="space-y-10">
      <section
        aria-labelledby="resposta-objetivo"
        className="mesh-panel rounded-3xl bg-warn-soft p-5 ring-1 ring-warn/15 [--mesh-1:transparent] [--mesh-2:transparent] sm:p-7"
      >
        <p className="eyebrow text-warn">{resposta.eyebrow}</p>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <h1 id="resposta-objetivo" className="min-w-0 text-xl font-extrabold tracking-tight sm:text-2xl">
            {resposta.objetivo}
          </h1>
          <button
            type="button"
            className={cn(LINK, "shrink-0 focus-visible:ring-offset-warn-soft")}
            onClick={() => abrirDetalhes("porque")}
          >
            Por quê?
          </button>
        </div>

        <dl className="mt-4">
          <div>
            <dt className="sr-only">Por mês</dt>
            <dd className="flex items-baseline gap-1.5">
              <span className="number-glow text-5xl font-extrabold tracking-tight text-warn tnum sm:text-6xl">
                <CountUp value={resposta.valorMes} />
              </span>
              <span className="text-lg font-bold text-ink-2">/mês</span>
            </dd>
            <dd className="mt-1 text-sm font-bold text-ink-2">{resposta.linhaValor}</dd>
          </div>
          <div className="mt-4">
            <dt className="sr-only">Hoje</dt>
            <dd className="text-lg font-bold tnum">{resposta.linhaFalta}</dd>
          </div>
        </dl>

        <p className="mt-3 text-sm text-ink-2">{resposta.frase}</p>
      </section>

      {resposta.porOndeComecar.sugestoes.length > 0 && (
        <section aria-labelledby="por-onde-comecar">
          <h2 id="por-onde-comecar" className="eyebrow mb-4">
            {resposta.porOndeComecar.titulo}
          </h2>
          <ListaNumerada itens={resposta.porOndeComecar.sugestoes} />
        </section>
      )}
    </div>
  );
}
