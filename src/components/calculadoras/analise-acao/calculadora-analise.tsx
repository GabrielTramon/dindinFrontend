"use client";

import { Check, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { ctaClasses } from "@/components/layout/cta-link";
import { Segmented } from "@/components/ui/segmented";
import { dataNoFuso } from "@/domain";
import type { DadosDaAcao } from "@/lib/cotacao-b3";
import { formatarDecimal, lerDecimal } from "@/lib/decimal";
import {
  pontosDoPeriodo,
  type HistoricoDePreco,
} from "@/lib/historico-de-preco";
import type { JurosDeReferencia } from "@/lib/juros-bcb";
import { cn } from "@/lib/utils";
import { BuscaPorCodigo, useBuscaDeCotacao } from "./busca-por-codigo";
import { CampoDecimal } from "./campo-decimal";
import { FiltroPorNota } from "./filtro-por-nota";
import {
  analisarAcao,
  conferirEntrada,
  lucroNaNota,
  PERIODOS_DE_ANOS,
  PERIODOS_DO_PRECO,
  reguaDaVez,
  type CampoAnalise,
  type CampoDaRegua,
  type EntradaAnalise,
  type Objetivo,
  type PeriodoDoPreco,
} from "./nota";
import { GraficoLucro } from "./grafico-lucro";
import { GraficoPilares } from "./grafico-pilares";
import { GraficoPreco } from "./grafico-preco";
import { NotaFlutuante } from "./nota-flutuante";
import { PlacarAnalise } from "./placar-analise";
import { camposSemDado, textosDaCotacao, textosDaFaixa } from "./preencher";
import { ResumoAnalise } from "./resumo-analise";
import {
  ajudaDoCdi,
  ajudaDoIpca,
  linhaDoJuroReal,
  NOME_DO_PERIODO,
  quandoFoiOPreco,
  resumoDaAnalise,
  resumoParaLeitor,
  ROTULO_DO_PERIODO,
  TEXTO_DA_BUSCA,
  TEXTO_DO_GRAFICO_DE_PRECO,
  TEXTO_DA_REGUA,
  TEXTO_DO_LUCRO,
  textoDoQueABuscaNaoTrouxe,
  textoDoQueFalta,
} from "./textos";

/*
  A calculadora de análise de ações: o foco (dividendos ou valorização/EUA),
  "é banco ou seguradora?", o preço (atual, mínima e máxima do período, e
  quanto ele andou), os fundamentos (P/L, ROE, dívida) e o DY. A nota se refaz
  a cada número digitado, sem botão.

  Embaixo da busca, "Filtrar por nota e DY" (FiltroPorNota): a lista das
  ações da última varredura da bolsa, com o foco e o período daqui; tocar
  numa delas busca ela.

  Em cima, o atalho "Buscar pelo código" (ações da B3): a busca preenche os
  campos, que continuam abertos pra conferir e ajustar. Trocar o período
  depois da busca troca a mínima, a máxima e a valorização que ela trouxe (as
  que a pessoa mexeu ficam como estão). Com a busca, o gráfico do preço do
  período aparece embaixo da escolha dele (GraficoPreco), com a mínima e a
  máxima dos campos tracejadas.

  Os períodos vão de 30 dias a "Tudo" (pedido do dono, 10/12/2026: "10 anos
  e toda a história"). Nos de anos (5, 10, Tudo) a valorização é a média ao
  ano, e o campo diz.

  Nada é salvo e nenhum campo da ação vem preenchido: o dindin não sugere ação
  nem número. A conta é a de nota.ts; as frases, as de textos.ts; o que a busca
  põe em cada campo, preencher.ts.

  A exceção são os dois campos da renda fixa (CDI e inflação de 12 meses), a
  régua do ROE e do DY: chegam do Banco Central pela página (`juros`, lidos no
  servidor uma vez por dia), dá pra trocar, e nem a busca nem o "Limpar" mexem
  neles — não são da ação.

  Em lg são duas colunas: os campos à esquerda e o cartão da nota (o placar e
  a nota de cada pilar) à direita, preso no topo enquanto ela rola pelos
  campos — só em tela alta (variante `tall`), onde o cartão cabe inteiro. Onde
  ele vem depois dos campos (celular, tela baixa), a NotaFlutuante acompanha.
  Embaixo de tudo, o que pesou na nota (pontos fortes, alertas, bom saber):
  fora do cartão preso, senão ele passaria por cima do texto ao rolar.
*/

type Textos = Record<CampoAnalise, string>;

const VAZIO: Textos = {
  precoAtual: "",
  minima: "",
  maxima: "",
  valorizacao: "",
  pl: "",
  roe: "",
  dividaEbitda: "",
  dy: "",
};

/** os campos que aceitam número negativo (o resto é preço ou DY) */
const ACEITA_NEGATIVO: ReadonlySet<CampoAnalise> = new Set([
  "valorizacao",
  "pl",
  "roe",
  "dividaEbitda",
]);

const OBJETIVOS: readonly { value: Objetivo; nome: string; frase: string }[] = [
  {
    value: "dividendos",
    nome: "Foco em dividendos",
    frase: "O Dividend Yield entra na nota, junto da dívida.",
  },
  {
    value: "valorizacao",
    nome: "Foco em valorização / EUA",
    frase: "O DY fica fora; entra a tendência do preço, junto da dívida.",
  },
];

/** o nome no celular: seis opções de "10 anos" não cabem na linha */
const CURTO: Record<PeriodoDoPreco, string> = {
  "30d": "30d",
  "3m": "3m",
  "1a": "1a",
  "5a": "5a",
  "10a": "10a",
  tudo: "Tudo",
};

// do menor pro maior, como toda escolha de período do site
const PERIODOS = PERIODOS_DO_PRECO.map((p) => ({
  value: p,
  label: ROTULO_DO_PERIODO[p],
  curto: CURTO[p],
}));

type TextosDaRegua = Record<CampoDaRegua, string>;

/** o CDI e a inflação que o Banco Central deu, como texto de campo ("13,65"); vazio se não veio */
function reguaDoBancoCentral(juros: JurosDeReferencia): TextosDaRegua {
  return {
    cdi: juros.cdi ? formatarDecimal(juros.cdi.valor, 2) : "",
    ipca: juros.ipca ? formatarDecimal(juros.ipca.valor, 2) : "",
  };
}

export function CalculadoraAnaliseAcao({
  juros,
}: {
  juros: JurosDeReferencia;
}) {
  const [objetivo, setObjetivo] = useState<Objetivo>("dividendos");
  const [banco, setBanco] = useState(false);
  const [periodo, setPeriodo] = useState<PeriodoDoPreco>("1a");
  const [textos, setTextos] = useState<Textos>(VAZIO);
  const deHoje = useMemo(() => reguaDoBancoCentral(juros), [juros]);
  const [textosDaRegua, setTextosDaRegua] = useState<TextosDaRegua>(deHoje);
  // a última ação que a busca trouxe, o histórico do gráfico e quando
  const [cotacao, setCotacao] = useState<{
    dados: DadosDaAcao;
    historico: HistoricoDePreco | null;
    em: Date;
  } | null>(null);

  const busca = useBuscaDeCotacao((dados, historico) => {
    setCotacao({ dados, historico, em: new Date() });
    // tudo de novo: o que a busca não trouxe fica vazio, nunca o número da ação anterior
    setTextos(textosDaCotacao(dados, periodo));
    setBanco(dados.bancoOuSeguradora ?? false);
  });

  const entrada = useMemo<EntradaAnalise>(() => {
    const ler = (c: CampoAnalise) =>
      lerDecimal(textos[c], { negativo: ACEITA_NEGATIVO.has(c) });
    return {
      objetivo,
      bancoOuSeguradora: banco,
      periodo,
      precoAtual: ler("precoAtual"),
      minima: ler("minima"),
      maxima: ler("maxima"),
      valorizacao: ler("valorizacao"),
      pl: ler("pl"),
      roe: ler("roe"),
      // banco: o campo some e a dívida não entra (o texto fica, se ela desmarcar)
      dividaEbitda: banco ? undefined : ler("dividaEbitda"),
      dy: ler("dy"),
      cdi: lerDecimal(textosDaRegua.cdi),
      // a inflação pode ser negativa (deflação)
      ipca: lerDecimal(textosDaRegua.ipca, { negativo: true }),
      // o histórico do lucro só vem da busca (não há campo pra ele)
      lucros: cotacao?.dados.lucros ?? undefined,
    };
  }, [objetivo, banco, periodo, textos, textosDaRegua, cotacao]);

  const { faltam, erros } = conferirEntrada(entrada);
  const resultado = useMemo(() => analisarAcao(entrada), [entrada]);
  const resumo = useMemo(
    () => (resultado ? resumoDaAnalise(entrada, resultado) : null),
    [entrada, resultado],
  );

  const vazio = Object.values(textos).every((t) => t === "");

  function campo(c: CampoAnalise) {
    return {
      id: `aa-${c}`,
      value: textos[c],
      onChange: (t: string) => setTextos((atual) => ({ ...atual, [c]: t })),
      erro: erros[c],
      negativo: ACEITA_NEGATIVO.has(c),
    };
  }

  const regua = reguaDaVez(entrada);
  // o gráfico aparece com o histórico, mesmo antes de a nota sair (falta campo)
  const lucro = useMemo(() => lucroNaNota(entrada.lucros), [entrada.lucros]);
  const mexeuNaRegua =
    textosDaRegua.cdi !== deHoje.cdi || textosDaRegua.ipca !== deHoje.ipca;

  function campoDaRegua(c: CampoDaRegua) {
    return {
      id: `aa-${c}`,
      value: textosDaRegua[c],
      onChange: (t: string) =>
        setTextosDaRegua((atual) => ({ ...atual, [c]: t })),
      erro: erros[c],
      negativo: c === "ipca",
    };
  }

  function limpar() {
    setTextos(VAZIO);
    setBanco(false);
    setCotacao(null);
    busca.limpar();
    // o botão some junto com os números: o foco volta pro primeiro campo
    document.getElementById("aa-codigo")?.focus();
  }

  function trocarPeriodo(novo: PeriodoDoPreco) {
    if (cotacao) {
      const antes = textosDaFaixa(cotacao.dados, periodo);
      const depois = textosDaFaixa(cotacao.dados, novo);
      setTextos((atual) => {
        const proximo = { ...atual };
        for (const c of ["minima", "maxima", "valorizacao"] as const) {
          if (atual[c] === antes[c]) proximo[c] = depois[c];
        }
        return proximo;
      });
    }
    setPeriodo(novo);
  }

  const linhasDaBusca = cotacao
    ? [
        quandoFoiOPreco(cotacao.dados.precoEm, cotacao.em),
        TEXTO_DA_BUSCA.confira,
        // o que ela já preencheu à mão sai do aviso
        textoDoQueABuscaNaoTrouxe(
          camposSemDado(cotacao.dados, { periodo, objetivo, banco }).filter(
            (c) => textos[c] === "",
          ),
        ),
        cotacao.dados.bancoOuSeguradora && banco ? TEXTO_DA_BUSCA.banco : null,
        cotacao.dados.lucros ? null : TEXTO_DO_LUCRO.naoVeioNaBusca,
      ].filter((linha): linha is string => linha !== null)
    : [];

  const nomePeriodo = NOME_DO_PERIODO[periodo];
  const aoAno = PERIODOS_DE_ANOS.has(periodo);

  // o gráfico do período: termina no preço da busca, no dia (de Brasília) em que a bolsa o registrou
  const grafico = useMemo(() => {
    if (!cotacao) return null;
    const { dados, historico, em } = cotacao;
    const dia = dataNoFuso(dados.precoEm ? new Date(dados.precoEm) : em);
    const pontos = historico
      ? pontosDoPeriodo(historico, periodo, { preco: dados.preco, dia })
      : null;
    return {
      pontos,
      desde:
        periodo === "tudo"
          ? (dados.periodos.tudo?.desde ?? pontos?.[0]?.[0] ?? null)
          : null,
      semGrafico: TEXTO_DO_GRAFICO_DE_PRECO.semGrafico(
        periodo,
        historico?.semanal?.[0]?.[0] ?? null,
      ),
    };
  }, [cotacao, periodo]);

  return (
    <div className="grid min-w-0 gap-12">
      <div className="grid min-w-0 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-12">
        <div className="grid min-w-0 gap-10">
          <BuscaPorCodigo
            busca={busca}
            linhas={linhasDaBusca}
            extra={
              <FiltroPorNota
                objetivo={objetivo}
                periodo={periodo}
                onEscolher={(codigo) => void busca.buscar(codigo)}
              />
            }
          />

          <form
            noValidate
            onSubmit={(e) => e.preventDefault()}
            aria-label="Dados da ação"
            className="grid min-w-0 gap-10"
          >
            {/* o foco e o tipo de empresa: mudam o que entra na nota */}
            <fieldset className="grid min-w-0 gap-4">
              <legend className="mb-4 text-xl font-extrabold tracking-tight">
                O que você busca
              </legend>
              <div
                role="radiogroup"
                aria-label="Seu foco"
                className="grid gap-3 sm:grid-cols-2"
              >
                {OBJETIVOS.map((o) => (
                  <label
                    key={o.value}
                    className={cn(
                      "group relative grid min-h-11 cursor-pointer gap-1 rounded-2xl border border-input bg-card p-4 pl-12 transition-[border-color,background-color] duration-(--duration-base) motion-reduce:transition-none",
                      "hover:border-border-strong has-[:checked]:border-primary has-[:checked]:bg-accent",
                      "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background",
                    )}
                  >
                    <input
                      type="radio"
                      name="aa-objetivo"
                      value={o.value}
                      checked={objetivo === o.value}
                      onChange={() => setObjetivo(o.value)}
                      className="peer sr-only"
                    />
                    {/* a bolinha do radio, desenhada com os tokens */}
                    <span
                      aria-hidden="true"
                      className="absolute top-4.5 left-4 flex size-5 items-center justify-center rounded-full border-2 border-input bg-card group-has-[:checked]:border-primary"
                    >
                      <span className="size-2.5 scale-0 rounded-full bg-primary transition-transform duration-(--duration-base) ease-out-expo group-has-[:checked]:scale-100 motion-reduce:transition-none" />
                    </span>
                    <span className="font-extrabold">{o.nome}</span>
                    <span className="text-sm text-pretty text-ink-2">
                      {o.frase}
                    </span>
                  </label>
                ))}
              </div>

              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-bold">
                {/* checkbox nativo (teclado e leitor de tela de graça), desenhado com os tokens */}
                <span className="relative flex size-5 shrink-0">
                  <input
                    type="checkbox"
                    checked={banco}
                    onChange={(e) => setBanco(e.target.checked)}
                    aria-describedby="aa-banco-ajuda"
                    className="peer size-5 cursor-pointer appearance-none rounded-md border-2 border-input bg-card outline-none checked:border-primary checked:bg-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  />
                  <Check
                    aria-hidden="true"
                    strokeWidth={3}
                    className="pointer-events-none absolute inset-0.5 size-4 text-primary-foreground opacity-0 peer-checked:opacity-100"
                  />
                </span>
                É banco ou seguradora?
              </label>
              <p
                id="aa-banco-ajuda"
                className="-mt-3 pl-8 text-sm text-pretty text-ink-2"
              >
                Pra eles, a dívida é a matéria-prima do negócio: marcando, ela
                sai da nota.
              </p>
            </fieldset>

            <fieldset className="grid min-w-0 gap-5">
              <legend className="mb-4 text-xl font-extrabold tracking-tight">
                Preço
              </legend>
              <div className="grid gap-2">
                <p aria-hidden="true" className="eyebrow">
                  Período da mínima e da máxima
                </p>
                <Segmented<PeriodoDoPreco>
                  name="aa-periodo"
                  label="Período da mínima e da máxima"
                  options={PERIODOS}
                  value={periodo}
                  onChange={trocarPeriodo}
                  size="sm"
                  className="w-full sm:max-w-[34rem]"
                />
              </div>
              {grafico &&
                (grafico.pontos ? (
                  <GraficoPreco
                    pontos={grafico.pontos}
                    periodo={periodo}
                    desde={grafico.desde}
                    minima={entrada.minima}
                    maxima={entrada.maxima}
                  />
                ) : (
                  <p className="rounded-2xl border border-dashed p-4 text-sm text-pretty text-ink-2">
                    {grafico.semGrafico}
                  </p>
                ))}
              <div className="grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                <CampoDecimal
                  {...campo("precoAtual")}
                  label="Preço atual"
                  ajuda="Na moeda da ação, R$ ou US$: a nota só usa proporções."
                  className="sm:col-span-2"
                />
                <CampoDecimal
                  {...campo("minima")}
                  label={`Mínima em ${nomePeriodo}`}
                  ajuda="O menor preço do período."
                />
                <CampoDecimal
                  {...campo("maxima")}
                  label={`Máxima em ${nomePeriodo}`}
                  ajuda="O maior preço do período."
                />
                <CampoDecimal
                  {...campo("valorizacao")}
                  label={
                    aoAno
                      ? `Valorização ao ano em ${nomePeriodo}`
                      : `Valorização em ${nomePeriodo}`
                  }
                  sufixo="%"
                  ajuda={
                    objetivo !== "valorizacao"
                      ? "Só entra na nota no foco em valorização."
                      : aoAno
                        ? "A média ao ano do período, com os proventos (ou a queda, com ±)."
                        : "Quanto o preço subiu (ou caiu, com ±) no período."
                  }
                  className="sm:col-span-2"
                />
              </div>
            </fieldset>

            <fieldset className="grid min-w-0 gap-5">
              <legend className="mb-4 text-xl font-extrabold tracking-tight">
                Fundamentos
              </legend>
              <div className="grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                <CampoDecimal
                  {...campo("pl")}
                  label="P/L (P/E)"
                  ajuda="Preço ÷ lucro por ação. Negativo é prejuízo."
                />
                <CampoDecimal
                  {...campo("roe")}
                  label="ROE"
                  sufixo="%"
                  ajuda="Lucro ÷ patrimônio da empresa."
                />
                {banco ? (
                  <p className="rounded-2xl border border-dashed p-4 text-sm text-pretty text-ink-2 sm:col-span-2">
                    <span className="font-bold text-foreground">
                      Dívida Líquida/EBITDA fora da nota.
                    </span>{" "}
                    Em banco e seguradora a dívida é a matéria-prima do negócio;
                    no lugar dela, a outra parte da saúde financeira vale o
                    pilar inteiro.
                  </p>
                ) : (
                  <CampoDecimal
                    {...campo("dividaEbitda")}
                    label="Dívida Líquida/EBITDA"
                    sufixo="x"
                    ajuda="Negativa = mais caixa que dívida. Vazia, a metade dela vale 0."
                    className="sm:col-span-2"
                  />
                )}
              </div>
              {lucro && <GraficoLucro lucro={lucro} />}
            </fieldset>

            <fieldset className="grid min-w-0 gap-5">
              <legend className="mb-4 text-xl font-extrabold tracking-tight">
                Proventos
              </legend>
              <CampoDecimal
                {...campo("dy")}
                label="Dividend Yield (DY)"
                sufixo="%"
                ajuda={
                  objetivo === "dividendos"
                    ? "Dividendos dos últimos 12 meses ÷ preço. Opcional, mas vazio vale 0."
                    : "No foco em valorização o DY não entra na nota."
                }
                className="sm:max-w-[calc(50%-0.75rem)]"
              />
            </fieldset>

            {/* a régua do ROE e do DY: vem do Banco Central, dá pra trocar */}
            <fieldset
              className="grid min-w-0 gap-5"
              aria-describedby="aa-regua-intro"
            >
              <legend className="mb-4 text-xl font-extrabold tracking-tight">
                {TEXTO_DA_REGUA.legenda}
              </legend>
              <p
                id="aa-regua-intro"
                className="-mt-2 text-sm text-pretty text-ink-2"
              >
                {TEXTO_DA_REGUA.intro}
              </p>
              <div className="grid items-start gap-x-6 gap-y-5 sm:grid-cols-2">
                <CampoDecimal
                  {...campoDaRegua("cdi")}
                  label={TEXTO_DA_REGUA.cdi}
                  sufixo="%"
                  ajuda={ajudaDoCdi(
                    juros.cdi?.em ?? null,
                    textosDaRegua.cdi !== deHoje.cdi,
                  )}
                />
                <CampoDecimal
                  {...campoDaRegua("ipca")}
                  label={TEXTO_DA_REGUA.ipca}
                  sufixo="%"
                  ajuda={ajudaDoIpca(
                    juros.ipca?.em ?? null,
                    textosDaRegua.ipca !== deHoje.ipca,
                  )}
                />
              </div>
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="text-sm font-bold text-pretty tnum">
                  {linhaDoJuroReal(regua)}
                </p>
                {mexeuNaRegua && (deHoje.cdi !== "" || deHoje.ipca !== "") && (
                  <button
                    type="button"
                    onClick={() => setTextosDaRegua(deHoje)}
                    className={cn(
                      ctaClasses("ghost"),
                      "-my-2 h-11 shrink-0 px-3",
                    )}
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    {TEXTO_DA_REGUA.voltar}
                  </button>
                )}
              </div>
            </fieldset>
          </form>
        </div>

        {/* a nota: em lg, presa no topo enquanto ela preenche os campos */}
        <section
          id="aa-nota"
          tabIndex={-1}
          aria-labelledby="aa-nota-titulo"
          className="surface-hero grid min-w-0 scroll-mt-24 gap-6 rounded-3xl border border-border/70 p-5 outline-none sm:p-7 lg:tall:sticky lg:tall:top-24"
        >
          <div className="flex min-w-0 items-center justify-between gap-3">
            <h2 id="aa-nota-titulo" className="eyebrow">
              Nota da ação
            </h2>
            {!vazio && (
              // -my-3.5: o botão de 44px ocupa a altura da linha do rótulo (aparecer não empurra o cartão)
              <button
                type="button"
                onClick={limpar}
                aria-label="Limpar os campos"
                className={cn(
                  ctaClasses("ghost"),
                  "-my-3.5 -mr-2 h-11 shrink-0 px-3",
                )}
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                Limpar
              </button>
            )}
          </div>
          {/* os números contam até o valor; quem lê a tela ouve só o resumo */}
          <p className="sr-only" aria-live="polite">
            {resultado ? resumoParaLeitor(resultado) : ""}
          </p>

          {resultado ? (
            <>
              <PlacarAnalise resultado={resultado} />
              <GraficoPilares
                resultado={resultado}
                className="border-t border-border/70 pt-5"
              />
            </>
          ) : (
            <p className="text-base text-pretty text-ink-2">
              {faltam.length > 0
                ? textoDoQueFalta(faltam)
                : "Confira o campo marcado: com ele certo, a nota aparece aqui."}
            </p>
          )}

          <p className="border-t border-border/70 pt-4 text-xs leading-relaxed text-pretty text-muted-foreground">
            Ferramenta educativa: aplica as regras desta página aos números dos
            campos. Não é recomendação de compra ou venda, e não olha notícias,
            setor nem o futuro da empresa.
          </p>
        </section>
      </div>

      {resumo && <ResumoAnalise resumo={resumo} />}
      <NotaFlutuante resultado={resultado} alvoId="aa-nota" />
    </div>
  );
}
