"use client";

import { IconeCategoria } from "@/components/categorias/icone-categoria";
import {
  beneficioPorTipo,
  categoriaPorSlug,
  nomeDoBeneficio,
  quemPaga,
  siglaDoVale,
  tiposDeVale,
  textosVale,
  type GastoFixo,
  type PagoCom,
  type Perfil,
  type Plano,
} from "@/domain";
import { textos } from "@/domain/textos";
import { formatBRL } from "@/lib/format";
import { STORAGE_KEYS, writeJSON } from "@/lib/storage";
import { cn } from "@/lib/utils";

/*
  "Seu vale", na aba Dividir: o vale à vista (pedido do dono, 26/11/2026 — "não
  tem nenhum lugar onde eu consiga ver o meu vale"). Mostra os vales, quanto
  deles paga as contas e, em cada conta, QUEM paga: o salário ou um vale. Tocar
  grava `GastoFixo.pagoCom` no perfil, e o plano se refaz na hora (a conta é a
  de `aplicarBeneficios`: o que o vale paga sai do salário e vira sobra).

  O marcado de cada conta é o mesmo que o plano usou (`quemPaga`): a escolha
  dela; sem escolha, o vale que paga a conta no automático; senão, o salário.
  Só aparece pra quem informou algum vale.
*/

/** o nome da conta como a pessoa vê: o que ela escreveu no "outro", ou o do catálogo */
function nomeDoGasto(g: GastoFixo): string {
  return g.nome?.trim() || categoriaPorSlug(g.categoria)?.nome || "Conta";
}

export function SeuVale({ plano, perfil }: { plano: Plano; perfil: Perfil }) {
  const tipos = tiposDeVale(perfil.beneficios);
  if (tipos.length === 0 || perfil.gastosFixos.length === 0) return null;
  const vales = (perfil.beneficios ?? []).filter((b) => b.valor > 0);
  const { pagaGastos, semUso, pagamentos } = plano.beneficios;
  const opcoes: { valor: PagoCom; rotulo: string }[] = [
    { valor: "salario", rotulo: textosVale.salario },
    ...tipos.map((t) => ({ valor: t, rotulo: siglaDoVale(t, perfil.beneficios) })),
  ];

  function escolher(indice: number, pagoCom: PagoCom) {
    const gastosFixos = perfil.gastosFixos.map((g, i) => (i === indice ? { ...g, pagoCom } : g));
    writeJSON(STORAGE_KEYS.perfil, { ...perfil, gastosFixos });
  }

  return (
    <section aria-labelledby="seu-vale-titulo" className="min-w-0">
      <h2 id="seu-vale-titulo" className="text-base font-extrabold tracking-tight">
        {textosVale.titulo}
      </h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {vales.map((b, i) => (
          <li
            key={`${b.tipo}-${i}`}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-accent/70 px-3 text-sm ring-1 ring-primary/15"
          >
            <IconeCategoria icone={beneficioPorTipo(b.tipo)?.icone ?? "Ticket"} className="size-4 text-primary" />
            <span className="font-bold text-ink-2">{nomeDoBeneficio(b)}</span>
            <span className="font-extrabold tnum">{formatBRL(b.valor)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm font-bold text-pretty text-foreground tnum">{textosVale.paga(pagaGastos)}</p>
      {semUso >= 1 && <p className="mt-0.5 text-sm text-ink-2 tnum">{textos.vales.semUso(semUso)}</p>}

      <h3 className="mt-5 eyebrow">{textosVale.pergunta}</h3>
      <p className="mt-1 text-sm text-ink-2">{textosVale.ajuda}</p>
      <ul className="mt-2 divide-y divide-border/60">
        {perfil.gastosFixos.map((g, i) => {
          const nome = nomeDoGasto(g);
          const marcado = quemPaga(g, i, perfil.beneficios, pagamentos);
          const pagoPeloVale = pagamentos.filter((p) => p.indice === i).reduce((acc, p) => acc + p.valor, 0);
          const sigla = marcado === "salario" ? null : siglaDoVale(marcado, perfil.beneficios);
          const parcial = sigla !== null && pagoPeloVale >= 1 && pagoPeloVale < g.valor - 0.5;
          const grupo = `seu-vale-${i}`;
          return (
            <li key={`${g.categoria}-${i}`} className="grid min-w-0 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="flex min-w-0 items-center gap-2">
                <IconeCategoria
                  icone={categoriaPorSlug(g.categoria)?.icone ?? "Tag"}
                  className="size-4 shrink-0 text-ink-3"
                />
                <p className="min-w-0 flex-1 truncate text-sm font-bold">{nome}</p>
                <p className="shrink-0 text-sm font-bold tnum">{formatBRL(g.valor)}</p>
              </div>
              {/* radio nativo desenhado como pílula: setas trocam, um só Tab por conta */}
              <div role="radiogroup" aria-label={textosVale.grupo(nome)} className="flex flex-wrap gap-1.5 sm:justify-end">
                {opcoes.map((o) => (
                  <label
                    key={o.valor}
                    className={cn(
                      "press inline-flex h-11 min-w-16 cursor-pointer items-center justify-center rounded-full px-3 text-sm font-bold select-none",
                      "bg-muted/80 text-ink-2 ring-1 ring-border/60 hover:bg-accent hover:text-foreground",
                      "has-checked:bg-primary has-checked:text-primary-foreground has-checked:ring-primary",
                      "has-focus-visible:ring-3 has-focus-visible:ring-ring has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background",
                    )}
                  >
                    <input
                      type="radio"
                      name={grupo}
                      value={o.valor}
                      checked={marcado === o.valor}
                      onChange={() => escolher(i, o.valor)}
                      className="sr-only"
                    />
                    {o.rotulo}
                  </label>
                ))}
              </div>
              {parcial && sigla !== null && (
                <p className="text-xs text-ink-2 tnum sm:col-span-2 sm:text-right">
                  {textosVale.parcial(sigla, pagoPeloVale, g.valor)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
