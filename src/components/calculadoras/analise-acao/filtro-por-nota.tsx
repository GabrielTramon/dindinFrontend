"use client";

import {
  ChevronDown,
  CircleAlert,
  LoaderCircle,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { ctaClasses } from "@/components/layout/cta-link";
import { Segmented } from "@/components/ui/segmented";
import { pedirNotasDaBolsa, type NotasDaBolsa } from "@/lib/api-bolsa";
import { cn } from "@/lib/utils";
import { CampoDecimal } from "./campo-decimal";
import {
  filtrarNotas,
  lerCamposDoFiltro,
  periodoDoFiltro,
  type CamposDoFiltro,
  type OrdemDoFiltro,
} from "./filtro";
import type { Objetivo, PeriodoDoPreco } from "./nota";
import {
  comoOFiltroCalcula,
  contagemDoFiltro,
  dyNaLinha,
  linhaDoFiltroParaLeitor,
  mostrarMais,
  TEXTO_DO_FILTRO,
} from "./textos";

/*
  "Filtrar por nota e DY" (pedido do dono, 10/12/2026: "na hora de buscar a
  ação, filtrar por nota da ação e por DY acima de X"), embaixo da busca:
  abre um painel com "Nota a partir de" e "DY a partir de" e a lista das
  ações que passam; tocar numa ação busca ela, como escolher pelo nome.

  A lista é a da API (GET /bolsa/notas): a nota de cada ação da última
  varredura da bolsa, com o foco e o período do formulário (nos períodos de
  anos, 1 ano: a varredura não tem os outros). Sem rótulo de veredito
  (decisão do dono: a lista é aberta a todos, e um "Boa oportunidade" ao lado
  de cada nome viraria recomendação) e sem ordem por popularidade: a da nota
  ou a do DY, que a pessoa escolhe.

  A lista é pedida na primeira abertura e guardada por foco + período
  enquanto a página está aberta. A lógica (ler os campos, filtrar, ordenar)
  é filtro.ts; as frases, textos.ts.
*/

/** quantas linhas a lista mostra de cada vez */
const PASSO = 20;

const ORDENS: readonly { value: OrdemDoFiltro; label: string }[] = [
  { value: "nota", label: "Nota" },
  { value: "dy", label: "DY" },
];

type Carga = { tipo: "ok"; notas: NotasDaBolsa } | { tipo: "erro" };

interface FiltroPorNotaProps {
  objetivo: Objetivo;
  periodo: PeriodoDoPreco;
  /** a pessoa tocou numa ação da lista */
  onEscolher: (codigo: string) => void;
}

export function FiltroPorNota({
  objetivo,
  periodo,
  onEscolher,
}: FiltroPorNotaProps) {
  const [aberto, setAberto] = useState(false);
  const [campos, setCampos] = useState<CamposDoFiltro>({ nota: "", dy: "" });
  const [ordem, setOrdem] = useState<OrdemDoFiltro>("nota");
  const [mostrar, setMostrar] = useState(PASSO);
  // foco + período → a lista da API (ou o erro); sem a chave = ainda carregando
  const [cargas, setCargas] = useState<Record<string, Carga>>({});
  const idPainel = useId();

  const periodoDaLista = periodoDoFiltro(periodo);
  const chave = `${objetivo}:${periodoDaLista}`;
  const carga = cargas[chave];

  useEffect(() => {
    if (!aberto || carga) return;
    const controle = new AbortController();
    void pedirNotasDaBolsa(objetivo, periodoDaLista, {
      signal: controle.signal,
    }).then((r) => {
      if (r.tipo === "cancelado") return;
      setCargas((atual) => ({
        ...atual,
        [chave]:
          r.tipo === "ok" ? { tipo: "ok", notas: r.notas } : { tipo: "erro" },
      }));
    });
    return () => controle.abort();
  }, [aberto, carga, chave, objetivo, periodoDaLista]);

  const leitura = lerCamposDoFiltro(campos);
  const { notaMinima, dyMinimo } = leitura;
  const passam = useMemo(
    () =>
      carga?.tipo === "ok"
        ? filtrarNotas(carga.notas.acoes, { notaMinima, dyMinimo, ordem })
        : [],
    [carga, notaMinima, dyMinimo, ordem],
  );

  function mudar(campo: keyof CamposDoFiltro, texto: string) {
    setCampos((atual) => ({ ...atual, [campo]: texto }));
    setMostrar(PASSO);
  }

  function escolher(codigo: string) {
    setAberto(false);
    onEscolher(codigo);
  }

  return (
    <div className="grid min-w-0 gap-4 border-t border-border/70 pt-4">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-controls={idPainel}
        className={cn(ctaClasses("ghost"), "-mx-3 h-11 w-fit px-3")}
      >
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        {TEXTO_DO_FILTRO.botao}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 transition-transform duration-(--duration-base) motion-reduce:transition-none",
            aberto && "rotate-180",
          )}
        />
      </button>

      {aberto && (
        <div id={idPainel} className="enter-up grid min-w-0 gap-5">
          <div className="grid items-start gap-x-6 gap-y-4 sm:grid-cols-2">
            <CampoDecimal
              id="aa-filtro-nota"
              label={TEXTO_DO_FILTRO.nota}
              value={campos.nota}
              onChange={(t) => mudar("nota", t)}
              erro={leitura.erros.nota}
              ajuda={TEXTO_DO_FILTRO.ajudaDaNota}
              placeholder="70"
            />
            <CampoDecimal
              id="aa-filtro-dy"
              label={TEXTO_DO_FILTRO.dy}
              value={campos.dy}
              onChange={(t) => mudar("dy", t)}
              erro={leitura.erros.dy}
              sufixo="%"
              ajuda={TEXTO_DO_FILTRO.ajudaDoDy}
              placeholder="6"
            />
          </div>

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p className="min-w-0 flex-1 basis-60 text-sm text-pretty text-ink-2">
              {comoOFiltroCalcula(objetivo, periodo, periodoDaLista)}
            </p>
            <Segmented<OrdemDoFiltro>
              name="aa-filtro-ordem"
              label={TEXTO_DO_FILTRO.ordem}
              options={ORDENS}
              value={ordem}
              onChange={setOrdem}
              size="sm"
              className="w-40"
            />
          </div>

          <div role="status" aria-live="polite" className="grid min-w-0 gap-3">
            {!carga && (
              <p className="flex items-center gap-2 text-sm text-ink-2">
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
                {TEXTO_DO_FILTRO.carregando}
              </p>
            )}
            {carga?.tipo === "erro" && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="flex gap-2 text-sm font-semibold text-pretty text-warn">
                  <CircleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                  {TEXTO_DO_FILTRO.foraDoAr}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setCargas((atual) =>
                      Object.fromEntries(
                        Object.entries(atual).filter(([k]) => k !== chave),
                      ),
                    )
                  }
                  className={cn(ctaClasses("ghost"), "h-11 px-3")}
                >
                  {TEXTO_DO_FILTRO.tentarDeNovo}
                </button>
              </div>
            )}
            {carga?.tipo === "ok" &&
              (carga.notas.data === null ? (
                <p className="text-sm text-pretty text-ink-2">
                  {TEXTO_DO_FILTRO.semVarredura}
                </p>
              ) : (
                <p className="text-sm font-bold tnum">
                  {contagemDoFiltro(
                    passam.length,
                    carga.notas.acoes.length,
                    carga.notas.data,
                  )}
                </p>
              ))}
          </div>

          {carga?.tipo === "ok" && carga.notas.data !== null && (
            <div className="grid min-w-0 gap-2">
              {passam.length === 0 ? (
                <p className="rounded-2xl border border-dashed p-4 text-sm text-pretty text-ink-2">
                  {TEXTO_DO_FILTRO.nenhuma}
                </p>
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="flex items-center gap-3 px-3 text-xs font-bold tracking-wider text-muted-foreground uppercase"
                  >
                    <span className="min-w-0 flex-1">
                      {TEXTO_DO_FILTRO.colunas.acao}
                    </span>
                    <span className="w-14 shrink-0 text-right">
                      {TEXTO_DO_FILTRO.colunas.dy}
                    </span>
                    <span className="w-10 shrink-0 text-right">
                      {TEXTO_DO_FILTRO.colunas.nota}
                    </span>
                  </div>
                  <ul className="grid min-w-0 gap-0.5">
                    {passam.slice(0, mostrar).map((a) => (
                      // min-w-0: sem ele o item da grade cresce até o nome
                      // inteiro e a linha passa da tela no celular
                      <li key={a.codigo} className="min-w-0">
                        <button
                          type="button"
                          onClick={() => escolher(a.codigo)}
                          aria-label={linhaDoFiltroParaLeitor(a)}
                          className="press flex min-h-11 w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
                        >
                          <span className="flex min-w-0 flex-1 items-baseline gap-3">
                            <span className="w-16 shrink-0 font-extrabold tracking-wide">
                              {a.codigo}
                            </span>
                            <span className="min-w-0 truncate text-sm text-ink-2">
                              {a.nome}
                            </span>
                          </span>
                          <span className="w-14 shrink-0 text-right text-sm text-ink-2 tnum">
                            {dyNaLinha(a.dy)}
                          </span>
                          <span className="w-10 shrink-0 text-right text-lg font-extrabold tnum">
                            {a.nota}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {passam.length > mostrar && (
                    <button
                      type="button"
                      onClick={() => setMostrar((m) => m + PASSO)}
                      className={cn(ctaClasses("ghost"), "h-11 w-fit px-3")}
                    >
                      {mostrarMais(Math.min(PASSO, passam.length - mostrar))}
                    </button>
                  )}
                </>
              )}
              <p className="text-xs leading-relaxed text-pretty text-muted-foreground">
                {TEXTO_DO_FILTRO.rodape}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
