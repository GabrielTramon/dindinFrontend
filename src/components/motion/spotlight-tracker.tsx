"use client";

import { useEffect } from "react";

/*
  Um pointermove global escreve --mx/--my (px) no [data-spotlight] sob o
  cursor; o <span class="spotlight"> filho do card desenha o brilho. Escreve
  também --px/--py (de 0 a 1), que o utilitário `tilt` usa pra inclinar o
  cartão. Só em dispositivo com hover. Montado uma vez, no root layout.
*/

export function SpotlightTracker() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    const mover = (e: PointerEvent) => {
      const alvo = (e.target as Element | null)?.closest<HTMLElement>("[data-spotlight]");
      if (!alvo) return;
      const r = alvo.getBoundingClientRect();
      alvo.style.setProperty("--mx", `${e.clientX - r.left}px`);
      alvo.style.setProperty("--my", `${e.clientY - r.top}px`);
      if (r.width > 0 && r.height > 0) {
        alvo.style.setProperty("--px", ((e.clientX - r.left) / r.width).toFixed(3));
        alvo.style.setProperty("--py", ((e.clientY - r.top) / r.height).toFixed(3));
      }
    };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => window.removeEventListener("pointermove", mover);
  }, []);
  return null;
}
