"use client";

import { ArrowRight, Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CountUp } from "@/components/motion/count-up";
import { MoneyInput } from "@/components/onboarding/money-input";
import { NumberInput } from "@/components/onboarding/number-input";
import { Marcador, SegmentBar } from "@/components/ui/segment-bar";
import { Segmented } from "@/components/ui/segmented";
import { TextField } from "@/components/ui/text-field";
import {
  entradasDoDecimo,
  guardarPor,
  MAX_MESES_SIMULADOS,
  PERIODOS_DA_TABELA,
  textosSimulador,
  type Plano,
} from "@/domain";
import { formatBRL, formatMeses, mascaraTaxa, taxaDoTexto, textoDaTaxa } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MAX_PCT_RENDIMENTO } from "./pote-comum";

/*
  "E se você mantiver?": quanto vira guardar um valor por mês durante um
  tempo. Enxuto: os atalhos de tempo (6 meses a 20 anos), o número grande com
  a barra do que é guardado e do que é rendimento, e uma linha dizendo com que
  valores a conta está sendo feita. Os campos (o que já tem, o valor, o
  rendimento, outro tempo, o 13º) ficam atrás de "Mudar os valores".

  É um simulador, não o plano: começa com o que a pessoa já tem guardado, o
  valor do Guardar e o rendimento que ela deu a ele, e o 13º quando ele entra
  no plano; mexer aqui não grava nada. Os valores do plano continuam mandando
  enquanto ela não digitar outro (trocar de ritmo no cartão muda aqui também).

  A conta é a do domínio (simulador.ts), com a mesma convenção de mês das
  projeções do plano — a mesma da calculadora, que está no link do fim.
*/

type Unidade = "anos" | "meses";

// a mesma ordem da calculadora: mês, depois ano
const UNIDADES: readonly { value: Unidade; label: string }[] = [
  { value: "meses", label: "meses" },
  { value: "anos", label: "anos" },
];

const MAXIMO: Record<Unidade, number> = { anos: MAX_MESES_SIMULADOS / 12, meses: MAX_MESES_SIMULADOS };

const ID_CAMPOS = "simulador-campos";

interface SimuladorTempoProps {
  plano: Plano;
  /** o que o Guardar separa por mês, em reais inteiros (o número grande do cartão) */
  valorDoPlano: number;
  /** o rendimento que a pessoa deu ao Guardar; ausente = não informou */
  taxaDoGuardar?: number;
}

export function SimuladorTempo({ plano, valorDoPlano, taxaDoGuardar }: SimuladorTempoProps) {
  // null = o que o perfil diz que ela tem guardado; número ou undefined (campo vazio) = o que ela digitou
  const [inicialDigitado, setInicialDigitado] = useState<number | undefined | null>(null);
  // null = o valor do plano (segue o ritmo); número ou undefined (campo vazio) = o que ela digitou
  const [valorDigitado, setValorDigitado] = useState<number | undefined | null>(null);
  // null = o rendimento do Guardar; string = o que ela digitou aqui (vazio = sem rendimento)
  const [taxaDigitada, setTaxaDigitada] = useState<string | null>(null);
  // começa em 5 anos: um dos atalhos, e tempo bastante pro rendimento aparecer
  const [tempo, setTempo] = useState<number | undefined>(5);
  const [unidade, setUnidade] = useState<Unidade>("anos");
  const [somarDecimo, setSomarDecimo] = useState(true);
  const [mudando, setMudando] = useState(false);

  const guardadoDoPlano = plano.perfil.guardado;
  const inicial = inicialDigitado === null ? guardadoDoPlano : (inicialDigitado ?? 0);
  const porMes = valorDigitado === null ? valorDoPlano : (valorDigitado ?? 0);
  const textoTaxa = taxaDigitada ?? textoDaTaxa(taxaDoGuardar);
  const taxaMensal = taxaDoTexto(textoTaxa, MAX_PCT_RENDIMENTO) ?? 0;
  const decimoDoPlano = plano.decimoTerceiro;
  const temDecimo = entradasDoDecimo(decimoDoPlano) !== null;
  const meses = tempo === undefined ? 0 : unidade === "anos" ? tempo * 12 : tempo;

  const escolhido = useMemo(
    () =>
      guardarPor({ inicial, porMes, taxaMensal, decimo: somarDecimo ? entradasDoDecimo(decimoDoPlano) : null }, meses),
    [inicial, porMes, taxaMensal, somarDecimo, decimoDoPlano, meses],
  );

  const editouValor = valorDigitado !== null && porMes !== valorDoPlano;
  const pagandoDivida = plano.degrau === 1 || plano.degrau === 3;
  const detalhe = textosSimulador.detalhe(escolhido.guardado, escolhido.rendimento);

  function trocarUnidade(nova: Unidade) {
    setUnidade(nova);
    // o número fica; só não pode passar do teto da unidade nova (600 anos não existe)
    if (tempo !== undefined) setTempo(Math.min(tempo, MAXIMO[nova]));
  }

  /** um atalho: 6 meses fica em meses; o resto, em anos (o campo de tempo mostra igual) */
  function escolherAtalho(m: number) {
    if (m % 12 === 0) {
      setUnidade("anos");
      setTempo(m / 12);
    } else {
      setUnidade("meses");
      setTempo(m);
    }
  }

  return (
    <section aria-labelledby="simulador-titulo" className="min-w-0">
      <h2 id="simulador-titulo" className="text-lg font-extrabold tracking-tight">
        {textosSimulador.titulo}
      </h2>
      <p className="mt-1 text-sm text-pretty text-ink-2 tnum">
        {textosSimulador.resumo({ porMes, inicial, taxaMensal, decimo: temDecimo && somarDecimo })}
      </p>

      {/* atalhos de tempo: radio nativo (setas trocam, um só Tab), desenhado como pílula */}
      <fieldset className="mt-4 min-w-0">
        <legend className="sr-only">{textosSimulador.periodos}</legend>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {PERIODOS_DA_TABELA.map((m) => (
            <label
              key={m}
              className={cn(
                "press flex h-11 min-w-0 cursor-pointer items-center justify-center rounded-full px-2 text-sm font-bold whitespace-nowrap select-none",
                "bg-muted/80 text-ink-2 ring-1 ring-border/60 hover:bg-accent hover:text-foreground",
                "has-checked:bg-primary has-checked:text-primary-foreground has-checked:shadow-cta has-checked:ring-primary",
                "has-focus-visible:ring-3 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background",
              )}
            >
              <input
                type="radio"
                name="simulador-periodo"
                value={m}
                checked={meses === m}
                onChange={() => escolherAtalho(m)}
                className="sr-only"
              />
              {formatMeses(m)}
            </label>
          ))}
        </div>
      </fieldset>

      {/* o número conta até o valor; quem lê a tela ouve só o resultado final */}
      <p className="sr-only" aria-live="polite">
        {meses > 0 ? `${textosSimulador.em(meses)}: ${formatBRL(escolhido.total)}. ${detalhe}.` : ""}
      </p>
      <div aria-hidden="true" className="mt-4 rounded-2xl bg-accent/60 p-4 ring-1 ring-primary/10 sm:p-5 dark:bg-accent/50">
        <p className="eyebrow">{textosSimulador.em(meses)}</p>
        {meses > 0 && (
          <>
            <p className="mt-1 text-4xl font-extrabold tracking-tighter text-primary tnum sm:text-5xl">
              <CountUp value={escolhido.total} />
            </p>
            <SegmentBar
              className="mt-3 h-2.5"
              enter
              segments={[
                { value: escolhido.guardado, className: "bg-chart-base" },
                { value: escolhido.rendimento >= 1 ? escolhido.rendimento : 0, className: "bg-chart-1" },
              ]}
            />
            <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2 tnum">
              <span className="inline-flex items-center gap-1.5">
                <Marcador className="bg-chart-base" />
                {textosSimulador.guardados(escolhido.guardado)}
              </span>
              {escolhido.rendimento >= 1 && (
                <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                  <Marcador className="bg-chart-1" />
                  {textosSimulador.deRendimento(escolhido.rendimento)}
                </span>
              )}
            </p>
          </>
        )}
      </div>

      <button
        type="button"
        aria-expanded={mudando}
        aria-controls={ID_CAMPOS}
        onClick={() => setMudando((v) => !v)}
        className="press group/mudar mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-sm font-bold text-primary outline-none hover:text-brand-deep focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {textosSimulador.mudarValores}
        <ChevronDown
          aria-hidden="true"
          className="size-4 transition-[rotate] duration-(--duration-enter) ease-spring group-aria-expanded/mudar:rotate-180 motion-reduce:transition-none"
        />
      </button>

      {mudando && (
        // items-start: a coluna mais alta (o tempo com a unidade embaixo) não estica a vizinha
        <div id={ID_CAMPOS} className="enter-up mt-3 grid min-w-0 items-start gap-4 sm:grid-cols-2">
          <MoneyInput
            id="simulador-inicial"
            label="Já tenho guardado"
            size="md"
            value={inicialDigitado === null ? guardadoDoPlano : inicialDigitado}
            onChange={(n) => setInicialDigitado(n)}
          />
          <div className="grid min-w-0 gap-1">
            <MoneyInput
              id="simulador-valor"
              label="Guardando por mês"
              size="md"
              value={valorDigitado === null ? valorDoPlano : valorDigitado}
              onChange={(n) => setValorDigitado(n)}
            />
            {editouValor && (
              <button
                type="button"
                onClick={() => setValorDigitado(null)}
                className="inline-flex min-h-11 items-center justify-self-start rounded-md text-sm font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
              >
                {textosSimulador.voltarAoPlano(valorDoPlano)}
              </button>
            )}
          </div>
          <TextField
            id="simulador-taxa"
            label="Rende ao mês (opcional)"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={textoTaxa}
            onChange={(e) => setTaxaDigitada(mascaraTaxa(e.target.value, MAX_PCT_RENDIMENTO))}
            suffix="% ao mês"
            className="min-w-0 tnum"
          />
          {/* o número e a unidade na mesma linha, como na calculadora; numa coluna estreita a unidade desce */}
          <div className="@container min-w-0">
            <div className="flex min-w-0 flex-col gap-2 @xs:flex-row @xs:items-end @xs:gap-3">
              <NumberInput
                id="simulador-tempo"
                label="Por quanto tempo"
                size="md"
                value={tempo}
                onChange={setTempo}
                parse={(t) => {
                  const digitos = t.replace(/\D/g, "").slice(0, 3);
                  return digitos === "" ? undefined : Math.min(MAXIMO[unidade], Number(digitos));
                }}
                format={String}
                placeholder="5"
                className="@xs:flex-1"
              />
              <Segmented<Unidade>
                name="simulador-unidade"
                label="Tempo em"
                options={UNIDADES}
                value={unidade}
                onChange={trocarUnidade}
                className="@xs:w-44"
              />
            </div>
          </div>
          {temDecimo && decimoDoPlano && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold sm:col-span-2">
              {/* checkbox nativo (teclado e leitor de tela de graça), desenhado com os tokens */}
              <span className="relative flex size-5 shrink-0">
                <input
                  type="checkbox"
                  checked={somarDecimo}
                  onChange={(e) => setSomarDecimo(e.target.checked)}
                  className="peer size-5 cursor-pointer appearance-none rounded-md border-2 border-input bg-card outline-none checked:border-primary checked:bg-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                />
                <Check
                  aria-hidden="true"
                  strokeWidth={3}
                  className="pointer-events-none absolute inset-0.5 size-4 text-primary-foreground opacity-0 peer-checked:opacity-100"
                />
              </span>
              {textosSimulador.decimo(decimoDoPlano.valor)}
            </label>
          )}
          {taxaMensal === 0 && <p className="text-sm text-ink-2 sm:col-span-2">{textosSimulador.semRendimento}</p>}
        </div>
      )}

      <div className="mt-4 space-y-1.5 border-t border-border/60 pt-4 text-xs text-muted-foreground">
        {pagandoDivida && <p>{textosSimulador.divida}</p>}
        <p>{textosSimulador.inflacao}</p>
      </div>
      <Link
        href="/calculadoras/juros-compostos"
        transitionTypes={["nav-forward"]}
        className="press group/calc mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {textosSimulador.calculadora}
        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-[translate] duration-(--duration-base) ease-out-expo group-hover/calc:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </section>
  );
}
