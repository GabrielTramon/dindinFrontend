import type { ReactNode } from "react";

/*
  A moldura das telas de conta (/entrar, /criar-conta, /esqueci-senha,
  /redefinir-senha, /conta): a coluna estreita de sempre, agora dentro de um
  cartão claro com a luz esmeralda no canto (surface-hero), que sobe ao
  entrar. Os estados de cada tela continuam nos componentes de dentro.
*/

export function MolduraConta({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-xl px-4 sm:px-6">
      <div className="surface-hero rise-in rounded-3xl border border-border/70 p-6 sm:p-10">{children}</div>
    </div>
  );
}
