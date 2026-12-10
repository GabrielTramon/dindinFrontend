import { CircleAlert, CircleCheck, Info, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ResumoDaAnalise } from "./textos";

/*
  O que pesou na nota: pontos fortes, alertas e "bom saber" (o que ficou fora
  da nota e os ajustes que a conta fez no que foi digitado). As frases vêm
  prontas de textos.ts, cada uma com o número que a gerou. O ícone e o título
  do bloco dizem o que é; a cor do ícone só acompanha.
*/

interface Bloco {
  titulo: string;
  itens: string[];
  vazio: string;
  icone: LucideIcon;
  cor: string;
}

export function ResumoAnalise({ resumo }: { resumo: ResumoDaAnalise }) {
  const blocos: Bloco[] = [
    {
      titulo: "Pontos fortes",
      itens: resumo.fortes,
      vazio: "Nenhum critério ficou forte com esses números.",
      icone: CircleCheck,
      cor: "text-primary",
    },
    {
      titulo: "Alertas",
      itens: resumo.alertas,
      vazio: "Nenhum alerta com esses números.",
      icone: CircleAlert,
      cor: "text-warn",
    },
  ];
  const bomSaber = [...resumo.foraDaNota, ...resumo.ajustes];
  if (bomSaber.length > 0) {
    blocos.push({ titulo: "Bom saber", itens: bomSaber, vazio: "", icone: Info, cor: "text-ink-3" });
  }

  return (
    <section aria-labelledby="aa-resumo-titulo" className="enter-up grid min-w-0 gap-6">
      <h2 id="aa-resumo-titulo" className="text-2xl font-extrabold tracking-tight">
        O que pesou na nota
      </h2>
      <div className={cn("grid min-w-0 items-start gap-4", blocos.length === 3 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
        {blocos.map((b) => {
          const Icone = b.icone;
          return (
            <div key={b.titulo} className="grid min-w-0 gap-3 rounded-2xl border bg-card p-5">
              <h3 className="flex items-center gap-2 font-extrabold">
                <Icone aria-hidden="true" strokeWidth={2.5} className={cn("size-5 shrink-0", b.cor)} />
                {b.titulo}
              </h3>
              {b.itens.length > 0 ? (
                <ul className="grid gap-2.5">
                  {b.itens.map((t) => (
                    <li key={t} className="text-sm text-pretty text-ink-2">
                      {t}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-pretty text-muted-foreground">{b.vazio}</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
