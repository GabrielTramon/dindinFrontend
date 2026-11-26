import { ListChecks, MessageCircleQuestion, RefreshCw } from "lucide-react";
import { Secao, TituloSecao } from "@/components/home/secao";
import { Reveal } from "@/components/motion/reveal";

/*
  Três passos numerados — é uma sequência de verdade, então o número importa.
  Cada passo é um cartão leve: o ícone num quadrado verde, o número grande e
  esmaecido no canto, o título e uma frase. Entram ao rolar em cascata
  (Reveal); no hover o cartão sobe um pouco, a sombra acende e um brilho segue
  o cursor (spotlight).
*/

const PASSOS = [
  {
    titulo: "Responde 9 perguntas",
    texto:
      "Salário, moradia, gastos fixos, dívidas e quanto tem guardado. Dois minutos, sem planilha.",
    Icone: MessageCircleQuestion,
  },
  {
    titulo: "Recebe o plano",
    texto:
      "Uma decisão clara pro mês: o que pagar primeiro, quanto separar e quanto pode gastar sem culpa.",
    Icone: ListChecks,
  },
  {
    titulo: "Volta quando quiser",
    texto:
      "Mudou o salário? Quitou algo? Refaz em segundos. E em breve, um lembrete por mês pra ajustar.",
    Icone: RefreshCw,
  },
];

export function ComoFunciona() {
  return (
    <Secao id="como-funciona" labelledBy="como-funciona-titulo">
      <TituloSecao id="como-funciona-titulo">Como funciona</TituloSecao>

      <ol className="mt-10 grid gap-4 md:grid-cols-3 md:gap-5">
        {PASSOS.map(({ titulo, texto, Icone }, i) => (
          <Reveal as="li" i={i} key={titulo}>
            <div
              data-spotlight
              className="group/passo relative isolate h-full overflow-hidden rounded-3xl border border-border/70 bg-card/80 p-6 shadow-card transition-[translate,box-shadow,border-color] duration-(--duration-enter) ease-out-expo hover:-translate-y-1 hover:border-border-strong hover:shadow-card-hover motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span aria-hidden="true" className="spotlight" />
              <div className="flex items-start justify-between gap-4">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-primary ring-1 ring-primary/15 transition-[rotate,scale] duration-(--duration-enter) ease-spring group-hover/passo:scale-105 group-hover/passo:-rotate-6 motion-reduce:transition-none">
                  <Icone aria-hidden="true" className="size-6" />
                </span>
                <span
                  aria-hidden="true"
                  className="text-6xl leading-none font-extrabold tracking-tighter text-primary/15 tnum transition-colors duration-(--duration-enter) group-hover/passo:text-primary/30 dark:text-primary/20"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-6 text-xl font-extrabold tracking-tight">{titulo}</h3>
              <p className="mt-2 text-ink-2">{texto}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </Secao>
  );
}
