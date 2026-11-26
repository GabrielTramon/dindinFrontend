"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";

/*
  Peças que os gráficos da carteira dividem (skill de dataviz): a largura
  medida (o SVG é desenhado em pixels, não esticado — linha de 2px continua
  2px e bolinha continua redonda), a chave de cada série na legenda e na dica,
  e o botão "Ver em tabela", o gêmeo acessível de todo gráfico.
*/

/** A largura do elemento, acompanhando o redimensionamento. 0 até medir. */
export function useLargura<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setLargura(Math.round(el.getBoundingClientRect().width));
    medir();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  return [ref, largura];
}

/** A chave da série: um traço curto (linha) ou um quadradinho (área, coluna). */
export function ChaveSerie({ forma, className }: { forma: "linha" | "area"; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block shrink-0", forma === "linha" ? "h-0.5 w-3.5 rounded-full" : "size-2.5 rounded-[3px]", className)}
    />
  );
}

/** A dica que segue o ponteiro: valor primeiro, nome depois. */
export function CaixaDaDica({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute top-0 z-10 min-w-44 rounded-xl border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-card",
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}

/** Onde a dica encosta: no meio do ponto, e pra dentro nas pontas (nunca sai da área). */
export function deslocamentoDaDica(fracao: number): string {
  if (fracao < 0.22) return "translateX(-8%)";
  if (fracao > 0.78) return "translateX(-92%)";
  return "translateX(-50%)";
}

/** "Ver em tabela" / "Ver o gráfico": o mesmo conteúdo, em linhas e colunas. */
export function BotaoTabela({ aberta, onClick, controla }: { aberta: boolean; onClick: () => void; controla: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={aberta}
      aria-controls={controla}
      className="press inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
    >
      {aberta ? "Esconder a tabela" : "Ver em tabela"}
    </button>
  );
}

/**
 * Os índices que ganham rótulo no eixo de baixo: no máximo uns `quantos`, com
 * passo fixo contado de trás pra frente a partir do último (o mês de hoje
 * sempre tem rótulo, e o espaço entre dois rótulos é sempre o mesmo — arredondar
 * divisões fracionárias deixava "abr → jul" maior que "fev → abr").
 */
export function indicesDoEixo(n: number, quantos: number): Set<number> {
  if (n <= quantos) return new Set(Array.from({ length: n }, (_, i) => i));
  const passo = Math.max(1, Math.ceil((n - 1) / Math.max(1, quantos - 1)));
  const indices = new Set<number>();
  for (let i = n - 1; i >= 0; i -= passo) indices.add(i);
  return indices;
}
