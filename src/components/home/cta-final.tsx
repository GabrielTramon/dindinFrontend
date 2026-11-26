import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { CtaLink } from "@/components/layout/cta-link";
import { Secao } from "@/components/home/secao";
import { Reveal } from "@/components/motion/reveal";

/*
  Último convite. Bloco profundo na cor da marca (brand-block, nunca neon nos
  dois temas), dentro do container — não full-bleed. Entra ao rolar, tem uma
  luz interna nos cantos (mesh-panel, ::before), a borda de luz girando
  (halo-border, ::after) e a marca do dindin grande e esmaecida no canto,
  flutuando devagar (decoração: os degraus do "d" são a cascata do plano).
*/

export function CtaFinal() {
  return (
    <Secao labelledBy="cta-final-titulo">
      <Reveal className="mesh-panel halo-border rounded-3xl bg-brand-block p-8 text-brand-block-foreground sm:p-12">
        <span
          aria-hidden="true"
          className="flutua pointer-events-none absolute -right-8 -bottom-14 -z-10 text-brand-block-foreground/8 sm:-right-4 sm:-bottom-16"
        >
          <LogoMark className="size-56 -rotate-12 sm:size-80" />
        </span>
        <h2 id="cta-final-titulo" className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-5xl">
          Dois minutos. Um plano.
        </h2>
        <p className="mt-3 max-w-prose text-lg text-brand-block-muted">
          Responde agora, vê o resultado na hora e volta quando algo mudar. Sem cadastro, sem
          custo.
        </p>
        <CtaLink
          href="/plano"
          size="lg"
          variant="inverse"
          transitionTypes={["nav-forward"]}
          className="group/cta mt-8"
        >
          Montar meu plano
          <ArrowRight
            aria-hidden="true"
            className="size-5 transition-[translate] duration-(--duration-base) ease-out-expo group-hover/cta:translate-x-1 motion-reduce:transition-none"
          />
        </CtaLink>
      </Reveal>
    </Secao>
  );
}
