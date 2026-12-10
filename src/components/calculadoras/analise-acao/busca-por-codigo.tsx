"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { CircleAlert, CircleCheck, LoaderCircle, Search } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ctaClasses } from "@/components/layout/cta-link";
import {
  buscarNaLista,
  classeDoCodigo,
  indexarLista,
  normalizar,
  pedirListaDeAcoes,
  type AcaoDaLista,
} from "@/lib/acoes-b3";
import {
  normalizarCodigo,
  pedirCotacao,
  type DadosDaAcao,
} from "@/lib/cotacao-b3";
import type { HistoricoDePreco } from "@/lib/historico-de-preco";
import { cn } from "@/lib/utils";
import { FONTE_DA_COTACAO, TEXTO_DA_BUSCA } from "./textos";

/*
  "Buscar ação": a pessoa digita o nome da empresa ou o código e escolhe na
  lista ("banco do brasil" → BBAS3); a calculadora se preenche com o preço e
  os fundamentos (a rota /api/cotacoes, que pergunta à brapi). É um atalho:
  os campos continuam abertos pra conferir e ajustar, e ação dos EUA continua
  à mão. O campo começa vazio e a lista só aparece depois de 2 letras: o
  dindin não sugere ação.

  A lista das ações (/api/acoes) vem uma vez, no primeiro foco do campo, e a
  filtragem é aqui no navegador (`buscarNaLista`): digitar não gasta pedido.
  Sem a lista (rota fora do ar), o campo continua aceitando o código.

  O campo é o Autocomplete do Base UI (combobox com setas, Enter e Esc, lido
  pelo leitor de tela). Escolher na lista já busca; Enter sem escolher busca
  o código digitado ou, se for um nome, a primeira ação da lista. É um
  <form role="search"> separado do formulário dos números (form dentro de
  form não vale). O estado mora em useBuscaDeCotacao, com quem usa o bloco,
  pra que o "Limpar" da calculadora apague o campo e o aviso junto.
*/

export type EstadoDaBusca =
  | { tipo: "ocioso" }
  | { tipo: "buscando"; codigo: string }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "achou"; dados: DadosDaAcao };

type Lista = ReturnType<typeof indexarLista>;

export function useBuscaDeCotacao(
  onAchou: (dados: DadosDaAcao, historico: HistoricoDePreco | null) => void,
) {
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState<EstadoDaBusca>({ tipo: "ocioso" });
  const [lista, setLista] = useState<Lista | null>(null);
  const pedido = useRef<AbortController | null>(null);
  const pediuLista = useRef(false);
  // a resposta chega depois: preenche com o foco e o período de AGORA, não os do clique
  const aoAchar = useRef(onAchou);
  useEffect(() => {
    aoAchar.current = onAchou;
  });
  useEffect(() => () => pedido.current?.abort(), []);

  const sugestoes = useMemo(
    () => (lista ? buscarNaLista(lista, texto) : []),
    [lista, texto],
  );
  // digitou um nome (2 letras ou mais) que não está na lista; código válido fora dela não conta
  const semSugestao =
    lista !== null &&
    sugestoes.length === 0 &&
    normalizar(texto).replace(/ /g, "").length >= 2 &&
    !normalizarCodigo(texto);

  function carregarLista() {
    if (pediuLista.current) return;
    pediuLista.current = true;
    void pedirListaDeAcoes().then((acoes) => {
      if (acoes) setLista(indexarLista(acoes));
      else pediuLista.current = false; // tenta de novo no próximo foco
    });
  }

  /** busca o código escolhido; sem ele, o código digitado ou a primeira ação da lista */
  async function buscar(escolhido?: string) {
    pedido.current?.abort();
    const codigo =
      normalizarCodigo(escolhido ?? texto) ??
      (escolhido ? null : (sugestoes[0]?.codigo ?? null));
    if (!codigo) {
      setEstado({
        tipo: "erro",
        mensagem:
          texto.trim() === "" ? TEXTO_DA_BUSCA.vazio : TEXTO_DA_BUSCA.invalido,
      });
      return;
    }

    const controle = new AbortController();
    pedido.current = controle;
    setTexto(codigo);
    setEstado({ tipo: "buscando", codigo });
    const resposta = await pedirCotacao(codigo, { signal: controle.signal });
    // outra busca (ou o Limpar) passou na frente: esta resposta não vale mais
    if (resposta.tipo === "cancelado" || pedido.current !== controle) return;
    pedido.current = null;

    if (resposta.tipo === "achou") {
      setEstado({ tipo: "achou", dados: resposta.dados });
      aoAchar.current(resposta.dados, resposta.historico);
    } else if (resposta.tipo === "nao-achou") {
      setEstado({ tipo: "erro", mensagem: TEXTO_DA_BUSCA.naoAchou(codigo) });
    } else if (resposta.tipo === "invalido") {
      setEstado({ tipo: "erro", mensagem: TEXTO_DA_BUSCA.invalido });
    } else {
      setEstado({ tipo: "erro", mensagem: TEXTO_DA_BUSCA.foraDoAr });
    }
  }

  function limpar() {
    pedido.current?.abort();
    pedido.current = null;
    setTexto("");
    setEstado({ tipo: "ocioso" });
  }

  return {
    texto,
    setTexto,
    estado,
    sugestoes,
    semSugestao,
    carregarLista,
    buscar,
    limpar,
  };
}

interface BuscaPorCodigoProps {
  busca: ReturnType<typeof useBuscaDeCotacao>;
  /** as linhas embaixo do nome quando achou (de quando é o preço, o que faltou…) */
  linhas: string[];
  /** embaixo da busca, no mesmo cartão e fora do <form> (o filtro por nota e DY) */
  extra?: ReactNode;
  className?: string;
}

export function BuscaPorCodigo({
  busca,
  linhas,
  extra,
  className,
}: BuscaPorCodigoProps) {
  const {
    texto,
    setTexto,
    estado,
    sugestoes,
    semSugestao,
    carregarLista,
    buscar,
  } = busca;
  const [aberto, setAberto] = useState(false);
  // a lista abre na largura da linha toda (campo + botão): no celular o campo sozinho é estreito
  const linha = useRef<HTMLDivElement>(null);
  const buscando = estado.tipo === "buscando";
  const erro = estado.tipo === "erro" ? estado.mensagem : null;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setAberto(false);
    void buscar();
  }

  return (
    <div
      className={cn(
        "grid min-w-0 gap-4 rounded-3xl border border-border/70 bg-card p-5 sm:p-6",
        className,
      )}
    >
      <form
        role="search"
        noValidate
        onSubmit={enviar}
        aria-labelledby="aa-codigo-titulo"
        className="grid min-w-0 gap-4"
      >
        <div className="grid gap-1">
          <h2
            id="aa-codigo-titulo"
            className="text-xl font-extrabold tracking-tight"
          >
            {TEXTO_DA_BUSCA.titulo}
          </h2>
          <p id="aa-codigo-ajuda" className="text-sm text-pretty text-ink-2">
            {TEXTO_DA_BUSCA.ajuda}
          </p>
        </div>

        <Autocomplete.Root
          items={sugestoes}
          filteredItems={sugestoes}
          value={texto}
          onValueChange={(valor, detalhes) => {
            setTexto(valor);
            // escolher na lista (toque ou Enter na opção) já busca
            if (detalhes.reason === "item-press") void buscar(valor);
          }}
          itemToStringValue={(acao: AcaoDaLista) => acao.codigo}
          open={aberto && (sugestoes.length > 0 || semSugestao)}
          onOpenChange={setAberto}
          autoHighlight
        >
          <div ref={linha} className="flex min-w-0 gap-3">
            <div
              className={cn(
                "flex h-14 min-w-0 flex-1 items-center gap-3 rounded-2xl border border-input bg-background px-4 transition-[border-color,box-shadow] duration-(--duration-base) ease-out-expo motion-reduce:transition-none",
                "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
                "has-aria-invalid:border-warn has-aria-invalid:focus-within:ring-warn",
              )}
            >
              <Search
                aria-hidden="true"
                className="size-5 shrink-0 text-ink-3"
              />
              <label htmlFor="aa-codigo" className="sr-only">
                {TEXTO_DA_BUSCA.rotulo}
              </label>
              <Autocomplete.Input
                id="aa-codigo"
                placeholder={TEXTO_DA_BUSCA.placeholder}
                onFocus={carregarLista}
                maxLength={60}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                aria-invalid={erro ? true : undefined}
                aria-describedby="aa-codigo-ajuda aa-codigo-status"
                className="w-0 min-w-0 flex-1 bg-transparent text-lg font-bold text-foreground outline-none placeholder:font-normal placeholder:text-ink-3"
              />
            </div>
            <button
              type="submit"
              aria-disabled={buscando || undefined}
              className={cn(
                ctaClasses("primary"),
                "h-14 shrink-0 px-5 sm:px-6",
                buscando && "opacity-70",
              )}
            >
              {buscando && (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
              )}
              {buscando ? "Buscando…" : "Buscar"}
            </button>
          </div>

          <Autocomplete.Portal>
            <Autocomplete.Positioner
              anchor={linha}
              sideOffset={8}
              align="start"
              className="z-50 w-(--anchor-width) outline-none"
            >
              <Autocomplete.Popup
                className={cn(
                  "max-h-[min(24rem,var(--available-height))] overflow-y-auto overscroll-contain rounded-2xl border border-border/70 bg-card p-1.5 shadow-glass outline-none",
                  "origin-(--transform-origin) transition-[opacity,scale] duration-(--duration-base) ease-out-expo data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
                )}
              >
                <Autocomplete.Empty className="px-3 py-2.5 text-sm text-ink-2 empty:hidden">
                  {semSugestao ? TEXTO_DA_BUSCA.semSugestao : null}
                </Autocomplete.Empty>
                <Autocomplete.List>
                  {(acao: AcaoDaLista) => {
                    const classe = classeDoCodigo(acao.codigo);
                    return (
                      <Autocomplete.Item
                        key={acao.codigo}
                        value={acao}
                        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 outline-none select-none data-highlighted:bg-accent"
                      >
                        <span className="w-16 shrink-0 font-extrabold tracking-wide">
                          {acao.codigo}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-ink-2">
                          {acao.nome}
                        </span>
                        {classe && (
                          <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs font-bold text-ink-3">
                            {classe}
                          </span>
                        )}
                      </Autocomplete.Item>
                    );
                  }}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>

        {/* o que aconteceu com a busca: quem lê a tela ouve na hora */}
        <div
          id="aa-codigo-status"
          role="status"
          aria-live="polite"
          className="empty:hidden"
        >
          {erro && (
            <p className="flex gap-2 text-sm font-semibold text-pretty text-warn">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0"
              />
              {erro}
            </p>
          )}
          {estado.tipo === "achou" && (
            <div className="flex gap-2.5 rounded-2xl bg-accent px-4 py-3">
              <CircleCheck
                aria-hidden="true"
                className="mt-0.5 size-4.5 shrink-0 text-primary"
              />
              <div className="grid min-w-0 gap-1 text-sm text-pretty">
                <p className="font-extrabold">
                  {estado.dados.codigo}
                  {estado.dados.nome && (
                    <span className="font-semibold text-ink-2">
                      {" "}
                      · {estado.dados.nome}
                    </span>
                  )}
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
      {extra}
    </div>
  );
}
