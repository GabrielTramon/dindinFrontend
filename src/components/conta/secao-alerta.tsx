"use client";

import { BellRing, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { obterAlerta, type AlertaApi } from "@/lib/api-alertas";
import { resumoDaFaixa } from "./alerta-de-acoes-textos";

/*
  A entrada do alerta de ações dentro de /conta. Por enquanto o alerta é só
  pra contas liberadas no servidor: a seção só aparece quando o GET responde
  200. 403 (não liberada), rede ou 401 não mostram nada — quem cuida da sessão
  vencida é o GET /me da própria /conta.
*/

export function SecaoAlerta({ token }: { token: string }) {
  const [alerta, setAlerta] = useState<AlertaApi | null>(null);

  useEffect(() => {
    let vivo = true;
    obterAlerta(token).then(
      (visao) => {
        if (vivo) setAlerta(visao.alerta);
      },
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [token]);

  if (!alerta) return null;

  const estado = !alerta.salvo ? "Ainda não criado" : alerta.ativo ? `Ligado: ${resumoDaFaixa(alerta)}` : "Desligado";
  return (
    <section aria-labelledby="alerta-de-acoes" className="enter-up grid gap-3 border-t pt-6">
      <h2 id="alerta-de-acoes" className="eyebrow">
        Alerta de ações
      </h2>
      <Link
        href="/conta/alertas"
        className="group flex min-h-11 items-center gap-3 rounded-2xl border bg-card px-4 py-3 outline-none hover:border-border-strong focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <BellRing aria-hidden="true" className="size-5 shrink-0 text-primary" />
        <span className="grid min-w-0 flex-1">
          <span className="font-bold">E-mail quando uma ação entra na sua faixa de nota</span>
          <span className="text-sm text-pretty text-ink-2">{estado}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-2 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </section>
  );
}
