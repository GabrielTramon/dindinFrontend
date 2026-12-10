"use client";

import { ArrowDown } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { ResultadoAnalise } from "./nota";
import { VISUAL_DO_VEREDITO } from "./placar-analise";
import { VEREDITOS } from "./textos";

/*
  A nota que acompanha quem preenche: no celular (e em tela baixa, onde o
  cartão não fica preso no topo) o cartão da nota vem DEPOIS dos campos, e
  quem digita o P/L não via a nota mudar. Esta pílula aparece embaixo da tela
  só quando já há nota e o cartão ainda está ABAIXO do que se vê; um toque
  rola até ele. Quando o cartão entra na tela (ou já passou), ela some.

  Não é aria-live: quem lê a tela já ouve a nota pelo resumo do cartão.
*/

export function NotaFlutuante({ resultado, alvoId }: { resultado: ResultadoAnalise | null; alvoId: string }) {
  const [abaixo, setAbaixo] = useState(false);

  useEffect(() => {
    const alvo = document.getElementById(alvoId);
    if (!alvo) return;
    const observador = new IntersectionObserver(([e]) => {
      setAbaixo(!e.isIntersecting && e.boundingClientRect.top > 0);
    });
    observador.observe(alvo);
    return () => observador.disconnect();
  }, [alvoId]);

  if (!resultado || !abaixo) return null;
  const visual = VISUAL_DO_VEREDITO[resultado.veredito];
  const Icone = visual.icone;

  function irParaANota() {
    const alvo = document.getElementById(alvoId);
    if (!alvo) return;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    alvo.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "start" });
    // a pílula some quando o cartão aparece: o foco vai pro cartão, não se perde
    alvo.focus({ preventScroll: true });
  }

  return (
    <button
      type="button"
      onClick={irParaANota}
      aria-label={`Nota ${resultado.nota} de 100, ${VEREDITOS[resultado.veredito].nome}. Ver a nota completa`}
      className={cn(
        "enter-up fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex min-h-14 w-fit max-w-[calc(100%-2rem)] items-center gap-3 glass rounded-full border border-glass-border py-2 pr-4 pl-5 shadow-glass",
        "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <span className="eyebrow">Nota</span>
      <span className="text-2xl font-extrabold tracking-tight tnum">{resultado.nota}</span>
      <span className={cn("inline-flex items-center gap-1.5 rounded-full py-1 pr-3 pl-2 text-sm font-extrabold", visual.selo)}>
        <Icone aria-hidden="true" strokeWidth={2.5} className={cn("size-4 shrink-0", visual.iconeCor)} />
        {VEREDITOS[resultado.veredito].nome}
      </span>
      <ArrowDown aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
    </button>
  );
}
