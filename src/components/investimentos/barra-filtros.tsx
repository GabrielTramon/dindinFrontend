"use client";

import { Check, X } from "lucide-react";
import { classeDoCatalogo, type ClasseInvestimento } from "@/domain";
import { cn } from "@/lib/utils";
import { ChaveDaCor } from "./grafico-alocacao";
import { corDoTipo, opcoesDePeriodo, type CorDaFatia, type Periodo } from "./filtros";

/*
  Os filtros da carteira, numa faixa só acima de tudo (skill de dataviz:
  filtros numa linha acima dos gráficos, valendo pra todos):

  - Tipo: botões que ligam e desligam (aria-pressed), cada um com a cor do tipo
    na pizza. "Todos" aceso = nenhum filtro. Vale pra página inteira: o
    patrimônio, a pizza, o mês a mês e a lista passam a contar só os marcados.
  - Período: um grupo de rádios (setas trocam, uma parada só no Tab). Vale pro
    tempo: a tendência do cartão, os proventos, o "rendeu" e os gráficos mês a
    mês. A pizza é sempre a de hoje.

  No celular os tipos correm de lado (a faixa não vira um muro de botões); a
  partir de 640px eles quebram linha.
*/

const PILULA =
  "press inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-bold whitespace-nowrap outline-none transition-colors duration-(--duration-base) select-none motion-reduce:transition-none";
const APAGADA = "border-border bg-card text-ink-2 hover:border-border-strong hover:text-foreground";
const ACESA = "border-primary bg-accent text-accent-foreground";
const FOCO = "focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function BarraDeFiltros({
  hoje,
  tipos,
  marcados,
  cores,
  onAlternarTipo,
  onTodosOsTipos,
  periodo,
  onPeriodo,
  mostrarPeriodo,
  onLimpar,
}: {
  hoje: string;
  /** os tipos que a pessoa tem, na ordem da carteira */
  tipos: readonly ClasseInvestimento[];
  marcados: ReadonlySet<ClasseInvestimento>;
  cores: ReadonlyMap<ClasseInvestimento, CorDaFatia>;
  onAlternarTipo: (tipo: ClasseInvestimento) => void;
  onTodosOsTipos: () => void;
  periodo: Periodo;
  onPeriodo: (p: Periodo) => void;
  /** com um mês só de carteira não há período pra escolher */
  mostrarPeriodo: boolean;
  /** presente quando algum filtro está fora do padrão */
  onLimpar?: () => void;
}) {
  const mostrarTipos = tipos.length >= 2;
  if (!mostrarTipos && !mostrarPeriodo) return null;
  const todos = marcados.size === 0;

  return (
    <section aria-label="Filtros da carteira" className="grid gap-3 rounded-3xl border bg-card/80 p-3 sm:p-4">
      {mostrarTipos && (
        <div className="grid gap-2 sm:grid-cols-[5rem_minmax(0,1fr)] sm:items-center">
          <p id="filtro-tipo" className="eyebrow px-1 sm:px-0">
            Tipo
          </p>
          <div
            role="group"
            aria-labelledby="filtro-tipo"
            className="-mx-3 flex gap-2 overflow-x-auto px-3 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
          >
            <button type="button" aria-pressed={todos} onClick={onTodosOsTipos} className={cn(PILULA, FOCO, todos ? ACESA : APAGADA)}>
              {todos && <Check aria-hidden="true" className="size-4" />}
              Todos
            </button>
            {tipos.map((tipo) => {
              const aceso = marcados.has(tipo);
              return (
                <button
                  key={tipo}
                  type="button"
                  aria-pressed={aceso}
                  onClick={() => onAlternarTipo(tipo)}
                  className={cn(PILULA, FOCO, aceso ? ACESA : APAGADA)}
                >
                  {aceso ? <Check aria-hidden="true" className="size-4" /> : <ChaveDaCor cor={corDoTipo(cores, tipo)} />}
                  {classeDoCatalogo(tipo).nome}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mostrarPeriodo && (
        <div className="grid gap-2 sm:grid-cols-[5rem_minmax(0,1fr)] sm:items-center">
          <p id="filtro-periodo" className="eyebrow px-1 sm:px-0">
            Período
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="radiogroup" aria-labelledby="filtro-periodo" className="flex flex-wrap gap-2">
              {opcoesDePeriodo(hoje).map((o) => {
                const id = `periodo-${o.value}`;
                return (
                  <div key={o.value} className="flex">
                    <input
                      type="radio"
                      id={id}
                      name="periodo-carteira"
                      value={o.value}
                      checked={periodo === o.value}
                      onChange={() => onPeriodo(o.value)}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor={id}
                      className={cn(
                        PILULA,
                        APAGADA,
                        "peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
                      )}
                    >
                      {o.label}
                    </label>
                  </div>
                );
              })}
            </div>
            {onLimpar && (
              <button
                type="button"
                onClick={onLimpar}
                className={cn("press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-primary hover:bg-accent", FOCO)}
              >
                <X aria-hidden="true" className="size-4" />
                Limpar filtros
              </button>
            )}
          </div>
        </div>
      )}

      {!mostrarPeriodo && onLimpar && (
        <button
          type="button"
          onClick={onLimpar}
          className={cn("press inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-full px-3 text-sm font-bold text-primary hover:bg-accent", FOCO)}
        >
          <X aria-hidden="true" className="size-4" />
          Limpar filtros
        </button>
      )}
    </section>
  );
}
