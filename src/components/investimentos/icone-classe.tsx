import {
  Briefcase,
  Building,
  ChartCandlestick,
  Coins,
  Earth,
  Globe,
  Landmark,
  Layers,
  Percent,
  Tag,
  Umbrella,
  type LucideIcon,
} from "lucide-react";
import { classeDoCatalogo, type ClasseInvestimento } from "@/domain";
import { cn } from "@/lib/utils";

/*
  O ícone de cada tipo de investimento. O catálogo (domain/investimentos.ts)
  guarda o NOME do componente; o mapa fechado mora aqui, com import nomeado
  (nada de importar o lucide inteiro). Nome desconhecido cai no Tag.
*/

const ICONES: Record<string, LucideIcon> = {
  ChartCandlestick,
  Building,
  Layers,
  Globe,
  Earth,
  Coins,
  Landmark,
  Percent,
  Briefcase,
  Umbrella,
  Tag,
};

export function IconeClasse({ classe, className }: { classe: ClasseInvestimento; className?: string }) {
  const Icone = ICONES[classeDoCatalogo(classe).icone] ?? Tag;
  return <Icone aria-hidden="true" className={cn("size-5", className)} />;
}

/** O ícone num quadradinho verde suave: a marca de cada tipo nas listas. */
export function SeloClasse({ classe, className }: { classe: ClasseInvestimento; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground", className)}
    >
      <IconeClasse classe={classe} className="size-[1.15rem]" />
    </span>
  );
}
