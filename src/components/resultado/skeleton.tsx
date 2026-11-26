/*
  A silhueta da tela enquanto o perfil é lido do navegador: o cartão da
  resposta (o número grande, os passos do caminho e os 3 ritmos) e, ao lado,
  as abas com o começo do "Divida o que sobra". Mesmas alturas e o mesmo
  desenho de colunas, pra página não pular quando o plano chega. Os blocos são
  o trilho (bg-track) com um brilho atravessando; em reduced-motion ficam
  parados.
*/

const PASSOS = [0, 1, 2];
const RITMOS = [0, 1, 2];
const ABAS = [0, 1, 2];
const POTES = [0, 1];

export function Skeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="space-y-8 sm:space-y-10 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-12 lg:space-y-0"
    >
      <span className="sr-only">Carregando seu plano</span>

      <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-card sm:p-7">
        <div className="skeleton h-3 w-44 rounded-full" />
        <div className="skeleton mt-3 h-7 w-3/5 rounded-lg" />
        <div className="skeleton mt-5 h-12 w-48 rounded-xl sm:h-14" />
        <div className="skeleton mt-3 h-4 w-32 rounded-full" />
        <div className="skeleton mt-2 h-4 w-52 rounded-full" />
        <div className="mt-5 space-y-4 border-t border-border/60 pt-5">
          {PASSOS.map((p) => (
            <div key={p} className="flex items-start gap-3">
              <div className="skeleton mt-1 size-5 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-4/5 rounded-full" />
                <div className="skeleton h-3 w-2/5 rounded-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 border-t border-border/60 pt-5">
          <div className="skeleton h-3 w-40 rounded-full" />
          <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-2xl bg-muted/80 p-1">
            {RITMOS.map((r) => (
              <div key={r} className="skeleton h-14 rounded-xl" />
            ))}
          </div>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-3 gap-1 rounded-full bg-muted/80 p-1">
          {ABAS.map((a) => (
            <div key={a} className="skeleton h-11 rounded-full" />
          ))}
        </div>
        <div className="mt-6">
          <div className="skeleton h-5 w-40 rounded-full" />
          <div className="skeleton mt-3 h-8 w-44 rounded-lg" />
          <div className="skeleton mt-2 h-3.5 w-56 rounded-full" />
          <div className="skeleton mt-4 h-3.5 w-full rounded-full" />
          <div className="mt-3 divide-y divide-border/60">
            {POTES.map((p) => (
              <div key={p} className="flex items-center gap-3 py-4">
                <div className="skeleton size-2.5 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-24 rounded-full" />
                  <div className="skeleton h-3 w-36 rounded-full" />
                </div>
                <div className="skeleton h-11 w-36 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
