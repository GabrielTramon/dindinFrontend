"use client";

import { CircleAlert, CircleCheck, LoaderCircle, Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ctaClasses } from "@/components/layout/cta-link";
import { normalizarCodigo, pedirCotacao, type DadosDaAcao } from "@/lib/cotacao-b3";
import { cn } from "@/lib/utils";
import { FONTE_DA_COTACAO, TEXTO_DA_BUSCA } from "./textos";

/*
  "Buscar pelo código": a pessoa digita o código da B3 e a calculadora se
  preenche com o preço e os fundamentos (a rota /api/cotacoes, que pergunta à
  brapi). É um atalho: os campos continuam abertos pra conferir e ajustar, e
  ação dos EUA continua à mão. O campo começa vazio: o dindin não sugere ação.

  É um <form role="search"> separado do formulário dos números (form dentro de
  form não vale): o Enter no código busca. O estado mora em useBuscaDeCotacao,
  com quem usa o bloco, pra que o "Limpar" da calculadora apague o código e o
  aviso junto.
*/

export type EstadoDaBusca =
  | { tipo: "ocioso" }
  | { tipo: "buscando"; codigo: string }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "achou"; dados: DadosDaAcao };

export function useBuscaDeCotacao(onAchou: (dados: DadosDaAcao) => void) {
  const [codigo, setCodigo] = useState("");
  const [estado, setEstado] = useState<EstadoDaBusca>({ tipo: "ocioso" });
  const pedido = useRef<AbortController | null>(null);
  // a resposta chega depois: preenche com o foco e o período de AGORA, não os do clique
  const aoAchar = useRef(onAchou);
  useEffect(() => {
    aoAchar.current = onAchou;
  });
  useEffect(() => () => pedido.current?.abort(), []);

  async function buscar() {
    pedido.current?.abort();
    const normalizado = normalizarCodigo(codigo);
    if (!normalizado) {
      setEstado({ tipo: "erro", mensagem: codigo.trim() === "" ? TEXTO_DA_BUSCA.vazio : TEXTO_DA_BUSCA.invalido });
      return;
    }

    const controle = new AbortController();
    pedido.current = controle;
    setCodigo(normalizado);
    setEstado({ tipo: "buscando", codigo: normalizado });
    const resposta = await pedirCotacao(normalizado, { signal: controle.signal });
    // outra busca (ou o Limpar) passou na frente: esta resposta não vale mais
    if (resposta.tipo === "cancelado" || pedido.current !== controle) return;
    pedido.current = null;

    if (resposta.tipo === "achou") {
      setEstado({ tipo: "achou", dados: resposta.dados });
      aoAchar.current(resposta.dados);
    } else if (resposta.tipo === "nao-achou") {
      setEstado({ tipo: "erro", mensagem: TEXTO_DA_BUSCA.naoAchou(normalizado) });
    } else if (resposta.tipo === "invalido") {
      setEstado({ tipo: "erro", mensagem: TEXTO_DA_BUSCA.invalido });
    } else {
      setEstado({ tipo: "erro", mensagem: TEXTO_DA_BUSCA.foraDoAr });
    }
  }

  function limpar() {
    pedido.current?.abort();
    pedido.current = null;
    setCodigo("");
    setEstado({ tipo: "ocioso" });
  }

  return { codigo, setCodigo, estado, buscar, limpar };
}

interface BuscaPorCodigoProps {
  busca: ReturnType<typeof useBuscaDeCotacao>;
  /** as linhas embaixo do nome quando achou (de quando é o preço, o que faltou…) */
  linhas: string[];
  className?: string;
}

export function BuscaPorCodigo({ busca, linhas, className }: BuscaPorCodigoProps) {
  const { codigo, setCodigo, estado, buscar } = busca;
  const buscando = estado.tipo === "buscando";
  const erro = estado.tipo === "erro" ? estado.mensagem : null;

  function enviar(e: FormEvent) {
    e.preventDefault();
    void buscar();
  }

  return (
    <form
      role="search"
      noValidate
      onSubmit={enviar}
      aria-labelledby="aa-codigo-titulo"
      className={cn("grid min-w-0 gap-4 rounded-3xl border border-border/70 bg-card p-5 sm:p-6", className)}
    >
      <div className="grid gap-1">
        <h2 id="aa-codigo-titulo" className="text-xl font-extrabold tracking-tight">
          Buscar pelo código
        </h2>
        <p id="aa-codigo-ajuda" className="text-sm text-pretty text-ink-2">
          {TEXTO_DA_BUSCA.ajuda}
        </p>
      </div>

      <div className="flex min-w-0 gap-3">
        <div
          className={cn(
            "flex h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-input bg-background px-4 transition-[border-color,box-shadow] duration-(--duration-base) ease-out-expo motion-reduce:transition-none",
            "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
            "has-aria-invalid:border-warn has-aria-invalid:focus-within:ring-warn",
          )}
        >
          <Search aria-hidden="true" className="size-5 shrink-0 text-ink-3" />
          <label htmlFor="aa-codigo" className="sr-only">
            Código da ação na B3
          </label>
          <input
            id="aa-codigo"
            type="text"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase().replace(/[^A-Z0-9.]/g, ""))}
            maxLength={9}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            aria-invalid={erro ? true : undefined}
            aria-describedby="aa-codigo-ajuda aa-codigo-status"
            className="w-0 min-w-0 flex-1 bg-transparent text-lg font-extrabold tracking-wide text-foreground outline-none"
          />
        </div>
        <button
          type="submit"
          aria-disabled={buscando || undefined}
          className={cn(ctaClasses("primary"), "h-14 shrink-0 px-5 sm:px-6", buscando && "opacity-70")}
        >
          {buscando && <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
          {buscando ? "Buscando…" : "Buscar"}
        </button>
      </div>

      {/* o que aconteceu com a busca: quem lê a tela ouve na hora */}
      <div id="aa-codigo-status" role="status" aria-live="polite" className="empty:hidden">
        {erro && (
          <p className="flex gap-2 text-sm font-semibold text-pretty text-warn">
            <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {erro}
          </p>
        )}
        {estado.tipo === "achou" && (
          <div className="flex gap-2.5 rounded-2xl bg-accent px-4 py-3">
            <CircleCheck aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-primary" />
            <div className="grid min-w-0 gap-1 text-sm text-pretty">
              <p className="font-extrabold">
                {estado.dados.codigo}
                {estado.dados.nome && <span className="font-semibold text-ink-2"> · {estado.dados.nome}</span>}
              </p>
              {linhas.map((linha) => (
                <p key={linha} className="text-ink-2">
                  {linha}
                </p>
              ))}
              <p className="text-xs text-muted-foreground">
                Dados:{" "}
                <a
                  href={FONTE_DA_COTACAO.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline underline-offset-2 hover:text-foreground"
                >
                  {FONTE_DA_COTACAO.nome}
                </a>
              </p>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
