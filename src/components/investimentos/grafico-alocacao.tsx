"use client";

import { useRef, useState, type PointerEvent } from "react";
import { staggerStyle } from "@/components/motion/stagger";
import { Segmented } from "@/components/ui/segmented";
import type { ClasseInvestimento, ResumoCarteira } from "@/domain";
import { formatBRL, formatBRLCurto } from "@/lib/format";
import { cn } from "@/lib/utils";
import { fatiasPorInvestimento, fatiasPorTipo, type CorDaFatia, type FatiaDaPizza } from "./filtros";

/*
  Onde está o dinheiro: a pizza (uma rosca, com o total no meio) — pedido do
  dono, 26/11/2026: "um gráfico de pizza pra eu saber a porcentagem do meu
  dinheiro em relação ao tipo de investimento". Antes eram barras ranqueadas
  (a skill de dataviz prefere barras pra COMPARAR partes); a pizza responde
  melhor "quanto do todo é cada tipo", que é a pergunta dele. O que a skill
  pede pra pizza ficar honesta está aqui: cor por tipo (nunca pela posição, e
  a mesma com qualquer filtro), 2px de respiro entre as fatias, e a legenda ao
  lado com nome, % e valor escritos — ninguém precisa adivinhar ângulo, e o
  leitor de tela lê a legenda (a rosca é decoração pra ele).

  Passar o mouse (ou tocar) numa fatia ou numa linha da legenda acende a
  fatia e mostra a parte no meio da rosca. "Por tipo" leva à seção do tipo na
  lista; "Por investimento" abre o investimento.
*/

type Visao = "tipo" | "investimento";

const OPCOES = [
  { value: "tipo", label: "Por tipo" },
  { value: "investimento", label: "Por investimento" },
] as const;

/** quantos investimentos aparecem antes da fatia dos menores */
const MAIORES = 6;

/** as classes de cada cor (literais, pro Tailwind achar) */
export const COR_DA_FATIA: Record<CorDaFatia, { traco: string; fundo: string }> = {
  1: { traco: "stroke-cat-1", fundo: "bg-cat-1" },
  2: { traco: "stroke-cat-2", fundo: "bg-cat-2" },
  3: { traco: "stroke-cat-3", fundo: "bg-cat-3" },
  4: { traco: "stroke-cat-4", fundo: "bg-cat-4" },
  5: { traco: "stroke-cat-5", fundo: "bg-cat-5" },
  6: { traco: "stroke-cat-6", fundo: "bg-cat-6" },
  cinza: { traco: "stroke-cat-cinza", fundo: "bg-cat-cinza" },
};

/** O quadradinho da cor de um tipo (legenda, filtros). */
export function ChaveDaCor({ cor, className }: { cor: CorDaFatia; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-3 shrink-0 rounded-[4px]", COR_DA_FATIA[cor].fundo, className)} />;
}

// a rosca, desenhada em 220 × 220 e escalada pelo CSS
const LADO = 220;
const ESPESSURA = 28;
/** a fatia em foco engorda isso */
const ENGORDA = 6;
const RAIO = LADO / 2 - ESPESSURA / 2 - ENGORDA / 2 - 1;
const VOLTA = 2 * Math.PI * RAIO;
/** o traço do círculo mede 1000 (pathLength): 2px de respiro nessa escala */
const RESPIRO = (2 / VOLTA) * 1000;

interface Arco {
  fatia: FatiaDaPizza;
  /** onde começa e quanto mede, na volta de 1000 */
  inicio: number;
  tamanho: number;
}

function arcos(fatias: FatiaDaPizza[]): Arco[] {
  let andou = 0;
  return fatias.map((fatia) => {
    const inteiro = fatia.fracao * 1000;
    const arco = fatias.length === 1 ? { fatia, inicio: 0, tamanho: 1000 } : { fatia, inicio: andou + RESPIRO / 2, tamanho: Math.max(1.5, inteiro - RESPIRO) };
    andou += inteiro;
    return arco;
  });
}

/** Dinheiro no meio da rosca: até R$ 999.999 inteiro; daí pra cima, curto ("R$ 1,2 mi"). */
function dinheiroDoMeio(valor: number): string {
  return Math.abs(valor) >= 1e6 ? formatBRLCurto(valor) : formatBRL(valor);
}

export function GraficoAlocacao({
  resumo,
  cores,
  umTipoSo,
  onAbrir,
}: {
  resumo: ResumoCarteira;
  cores: ReadonlyMap<ClasseInvestimento, CorDaFatia>;
  /** o filtro deixou um tipo só: "por tipo" seria uma fatia de 100%, então a pizza já vem por investimento */
  umTipoSo: boolean;
  onAbrir: (id: string) => void;
}) {
  const [escolhida, setEscolhida] = useState<Visao>("tipo");
  const [ativa, setAtiva] = useState<string | null>(null);
  const ponteiro = useRef<string>("mouse");
  const visao: Visao = umTipoSo ? "investimento" : escolhida;

  const fatias = visao === "tipo" ? fatiasPorTipo(resumo, cores) : fatiasPorInvestimento(resumo, cores, MAIORES);
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  const emFoco = fatias.find((f) => f.chave === ativa) ?? null;
  const contagem =
    visao === "tipo"
      ? fatias.length === 1
        ? "em 1 tipo"
        : `em ${fatias.length} tipos`
      : resumo.ativos === 1
        ? "em 1 investimento"
        : `em ${resumo.ativos} investimentos`;

  // mouse: acende ao passar; toque e caneta: acende e apaga no toque
  const entrar = (chave: string) => (e: PointerEvent) => {
    ponteiro.current = e.pointerType;
    if (e.pointerType === "mouse") setAtiva(chave);
  };
  const sair = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setAtiva(null);
  };
  const tocar = (chave: string) => () => {
    if (ponteiro.current !== "mouse") setAtiva((a) => (a === chave ? null : chave));
  };

  return (
    <div className="@container grid min-w-0 gap-5">
      {!umTipoSo && (
        <Segmented
          name="alocacao"
          label="Ver a divisão"
          options={OPCOES}
          value={escolhida}
          onChange={(v) => {
            setEscolhida(v);
            setAtiva(null);
          }}
          size="sm"
          className="justify-self-start"
        />
      )}

      <div className="grid items-center gap-5 @[30rem]:grid-cols-[auto_minmax(0,1fr)] @[30rem]:gap-6">
        <div className="relative mx-auto size-52" onPointerLeave={sair}>
          <svg aria-hidden="true" viewBox={`0 0 ${LADO} ${LADO}`} className="size-full -rotate-90 overflow-visible">
            {arcos(fatias).map(({ fatia, inicio, tamanho }) => {
              const acesa = ativa === fatia.chave;
              return (
                <circle
                  key={fatia.chave}
                  cx={LADO / 2}
                  cy={LADO / 2}
                  r={RAIO}
                  pathLength={1000}
                  strokeDasharray={`${tamanho} ${1000 - tamanho}`}
                  strokeDashoffset={-inicio}
                  strokeWidth={acesa ? ESPESSURA + ENGORDA : ESPESSURA}
                  className={cn(
                    "fatia-pizza fill-none cursor-pointer",
                    COR_DA_FATIA[fatia.cor].traco,
                    ativa !== null && !acesa && "opacity-30",
                  )}
                  onPointerEnter={entrar(fatia.chave)}
                  onPointerDown={(e) => (ponteiro.current = e.pointerType)}
                  onClick={tocar(fatia.chave)}
                />
              );
            })}
          </svg>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center px-12 text-center">
            {emFoco ? (
              <>
                <span className="text-4xl leading-none font-extrabold tracking-tight">{emFoco.pct}%</span>
                <span className="mt-1.5 line-clamp-2 max-w-32 text-sm leading-tight font-bold text-pretty">{emFoco.nome}</span>
                <span className="mt-0.5 text-xs text-muted-foreground tnum">{formatBRL(emFoco.valor)}</span>
              </>
            ) : (
              <>
                <span className="eyebrow">Total</span>
                <span className="mt-1 text-2xl leading-none font-extrabold tracking-tight">{dinheiroDoMeio(total)}</span>
                <span className="mt-1 text-xs text-muted-foreground">{contagem}</span>
              </>
            )}
          </div>
        </div>

        <ul className="grid min-w-0 gap-0.5" aria-label={visao === "tipo" ? "Divisão por tipo de investimento" : "Divisão por investimento"}>
          {fatias.map((f, i) => {
            const acesa = ativa === f.chave;
            const conteudo = (
              <>
                <ChaveDaCor cor={f.cor} className={cn("transition-transform duration-(--duration-base) motion-reduce:transition-none", acesa && "scale-125")} />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate font-bold">{f.nome}</span>
                  <span className="truncate text-xs text-muted-foreground">{f.detalhe}</span>
                </span>
                <span className="grid shrink-0 justify-items-end">
                  <span className="font-extrabold tnum">{f.pct}%</span>
                  <span className="text-xs text-muted-foreground tnum">{formatBRL(f.valor)}</span>
                </span>
              </>
            );
            const classes = cn(
              "press flex w-full min-h-11 items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none transition-colors duration-(--duration-base) hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card motion-reduce:transition-none",
              acesa && "bg-accent/60",
            );
            const eventos = {
              onPointerEnter: entrar(f.chave),
              onPointerLeave: sair,
              onFocus: () => setAtiva(f.chave),
              onBlur: () => setAtiva(null),
            };
            return (
              <li key={f.chave} className="enter-up" style={staggerStyle(i)}>
                {f.investimentoId ? (
                  <button type="button" onClick={() => onAbrir(f.investimentoId!)} className={classes} {...eventos}>
                    {conteudo}
                  </button>
                ) : f.classe ? (
                  <a href={`#classe-${f.classe}`} className={classes} {...eventos}>
                    {conteudo}
                  </a>
                ) : (
                  <div className={cn(classes, "hover:bg-transparent")} onPointerEnter={entrar(f.chave)} onPointerLeave={sair}>
                    {conteudo}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
