import { ShieldCheck } from "lucide-react";
import { ROTULO_DEGRAU, type Degrau } from "@/domain";
import { cn } from "@/lib/utils";
import { Secao, TituloSecao } from "@/components/home/secao";
import { Reveal } from "@/components/motion/reveal";

/*
  O diferencial do produto: a cascata. Os rótulos vêm do domínio pra nunca
  divergir do que a tela do plano mostra. O degrau da dívida cara ganha
  destaque porque é onde a maioria começa — e onde mais se erra.
  Os degraus entram em cascata ao rolar e, a partir de sm, cada um recua
  0.75rem a mais (escada-degrau); a barra warn do destaque acende de cima
  pra baixo 300ms depois (mark-warn). Nos outros, um fio esmeralda se acende
  conforme o degrau entra na tela (escada-luz): o dinheiro descendo a escada.

  Desde 26/11/2026 a escada tem 3 degraus (dívida cara, dívida média, metas):
  o fôlego e a reserva saíram do plano. A reserva aparece embaixo, fora da
  escada, como o pote opcional que ela virou.
*/

const DEGRAUS: Degrau[] = [1, 3, 4];
const DEGRAU_DESTAQUE: Degrau = 1;

const EXPLICACAO: Partial<Record<Degrau, string>> = {
  1: "Rotativo do cartão passa de 400% ao ano. Nenhum investimento rende isso — por isso ele vem antes de qualquer aplicação.",
  3: "Financiamento e consignado: vale antecipar, depois das dívidas caras.",
  4: "Agora sim: um nome, um valor e uma data.",
};

export function OrdemCerta() {
  return (
    <Secao labelledBy="ordem-certa-titulo">
      <div className="grid gap-10 lg:grid-cols-5 lg:gap-14">
        <div className="lg:col-span-2">
          <TituloSecao id="ordem-certa-titulo">
            A ordem certa importa mais do que o valor.
          </TituloSecao>
          <p className="mt-4 max-w-prose text-lg text-ink-2">
            Todo real que sobra desce por esta escada. Um degrau só recebe quando o de cima está
            resolvido.
          </p>
        </div>

        <div className="lg:col-span-3">
        <ol>
          {DEGRAUS.map((degrau, i) => {
            const destaque = degrau === DEGRAU_DESTAQUE;
            return (
              <Reveal
                as="li"
                i={i}
                key={degrau}
                className={cn(
                  "escada-degrau group/degrau grid grid-cols-[2.75rem_1fr] gap-x-3 rounded-2xl border-t py-5 pr-3 pl-4 transition-[background-color] duration-(--duration-base) last:border-b hover:bg-accent/70 motion-reduce:transition-none",
                  destaque ? "mark-warn" : "escada-luz",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-7 w-10 items-center justify-center rounded-full bg-muted text-xs font-bold text-muted-foreground tnum transition-colors duration-(--duration-base) group-hover/degrau:bg-primary group-hover/degrau:text-primary-foreground",
                    destaque && "bg-warn-soft text-warn group-hover/degrau:bg-warn",
                  )}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-lg font-extrabold">{ROTULO_DEGRAU[degrau]}</h3>
                  <p className="mt-1 text-ink-2">{EXPLICACAO[degrau]}</p>
                </div>
              </Reveal>
            );
          })}
        </ol>

        {/* fora da escada (tracejado, um degrau mais pra dentro): a reserva é escolha da pessoa, não passo do plano */}
        <Reveal i={3} className="mt-6 flex gap-3 rounded-2xl border border-dashed border-primary/30 bg-accent/40 p-5 sm:ml-9">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-primary ring-1 ring-primary/15"
        >
          <ShieldCheck className="size-5" />
        </span>
        <div>
          <h3 className="text-lg font-extrabold">Reserva de emergência, se você quiser</h3>
          <p className="mt-1 text-ink-2">
            Ela não trava a escada nem atrasa a meta: no plano, é um pote opcional, e o dindin mostra quanto seria
            bom ter pra um imprevisto.
          </p>
        </div>
        </Reveal>
        </div>
      </div>
    </Secao>
  );
}
