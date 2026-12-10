import { CircleCheck, CircleX, Hourglass, type LucideIcon } from "lucide-react";
import { CountUp } from "@/components/motion/count-up";
import { cn } from "@/lib/utils";
import { REGUA, type ResultadoAnalise, type Veredito } from "./nota";
import { VEREDITOS } from "./textos";

/*
  O placar: a nota de 0 a 100 (número de destaque), o selo do veredito e a
  régua com as três faixas.

  Skill de dataviz: é um medidor (uma razão contra o limite), não um gráfico.
  A barra pinta SÓ a cor do veredito da vez: warn (terracota), chart-base
  (neutro) ou primary (verde), as cores de alerta e de "tudo certo" do site
  inteiro, que passam de 3:1 contra o card nos dois temas. As três nunca
  aparecem juntas (a dupla primary × warn falha no daltonismo lado a lado): as
  faixas embaixo são marcadas por traço e nome, não por cor, e o veredito
  sempre vem com ícone e palavra. A cor nunca diz sozinha.
*/

export const VISUAL_DO_VEREDITO: Record<Veredito, { icone: LucideIcon; barra: string; selo: string; iconeCor: string }> = {
  evitar: { icone: CircleX, barra: "bg-warn", selo: "bg-warn-soft", iconeCor: "text-warn" },
  aguardar: { icone: Hourglass, barra: "bg-chart-base", selo: "bg-chart-base/15", iconeCor: "text-chart-base" },
  boa: { icone: CircleCheck, barra: "bg-primary", selo: "bg-accent", iconeCor: "text-primary" },
};

const { aguardarDesde, boaDesde } = REGUA.veredito;
const FAIXAS: { veredito: Veredito; de: number; ate: number }[] = [
  { veredito: "evitar", de: 0, ate: aguardarDesde - 1 },
  { veredito: "aguardar", de: aguardarDesde, ate: boaDesde - 1 },
  { veredito: "boa", de: boaDesde, ate: 100 },
];

export function PlacarAnalise({ resultado }: { resultado: ResultadoAnalise }) {
  const { nota, veredito } = resultado;
  const visual = VISUAL_DO_VEREDITO[veredito];
  const Icone = visual.icone;

  return (
    <div className="grid min-w-0 gap-5">
      {/* o número e o selo: quem lê a tela ouve o resumo (aria-live, no cartão) */}
      <div aria-hidden="true" className="flex min-w-0 flex-wrap items-end gap-x-5 gap-y-3">
        <p className="flex items-baseline gap-1.5">
          <span className="number-glow text-7xl leading-none font-extrabold tracking-tighter text-foreground">
            <CountUp value={nota} format={(v) => String(Math.round(v))} />
          </span>
          <span className="text-xl font-bold text-ink-3">/100</span>
        </p>
        <p
          key={veredito}
          className={cn(
            "enter-up mb-1.5 inline-flex min-h-10 items-center gap-2 rounded-full py-1.5 pr-4 pl-2.5 text-base font-extrabold text-foreground",
            visual.selo,
          )}
        >
          <Icone aria-hidden="true" strokeWidth={2.5} className={cn("size-5 shrink-0", visual.iconeCor)} />
          {VEREDITOS[veredito].nome}
        </p>
      </div>

      <p className="text-pretty text-ink-2">{VEREDITOS[veredito].frase}</p>

      {/* a régua: a barra até a nota e, embaixo, as três faixas com o nome e o intervalo */}
      <div aria-hidden="true" className="grid gap-2">
        <div className="relative h-3 overflow-hidden rounded-full bg-track">
          <div
            className={cn(
              "h-full rounded-full transition-[width,background-color] duration-(--duration-slow) ease-out-expo motion-reduce:transition-none",
              visual.barra,
            )}
            style={{ width: `${nota}%` }}
          />
          {/* os cortes das faixas: um respiro da cor do card atravessando a barra */}
          {[aguardarDesde, boaDesde].map((corte) => (
            <span key={corte} className="absolute inset-y-0 w-0.5 bg-card" style={{ left: `calc(${corte}% - 1px)` }} />
          ))}
        </div>
        <ol className="grid grid-cols-[40fr_25fr_35fr] text-xs">
          {FAIXAS.map((f) => {
            const atual = f.veredito === veredito;
            return (
              <li
                key={f.veredito}
                className={cn("min-w-0 border-l border-border pl-1.5 first:border-l-0 first:pl-0", atual ? "text-foreground" : "text-muted-foreground")}
              >
                <span className={cn("block text-balance", atual && "font-extrabold")}>{VEREDITOS[f.veredito].nome}</span>
                <span className="block tnum">
                  {f.de}–{f.ate}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
