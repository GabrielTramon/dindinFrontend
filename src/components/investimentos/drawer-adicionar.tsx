"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ctaClasses } from "@/components/layout/cta-link";
import { staggerStyle } from "@/components/motion/stagger";
import { Drawer } from "@/components/ui/drawer";
import { CATALOGO_CLASSES, classeDoCatalogo, tituloDoInvestimento, type ClasseInvestimento, type Investimento } from "@/domain";
import { mensagemDeErro } from "@/components/conta/comum";
import type { NovoInvestimento } from "@/lib/api-investimentos";
import { cn } from "@/lib/utils";
import { FormInvestimento } from "./form-investimento";
import { errosDoServidor, montarNovo, rascunhoVazio, type Erros, type RascunhoInvestimento } from "./formulario";
import { SeloClasse } from "./icone-classe";
import { ehSessaoVencida } from "./usar-carteira";

/*
  "Adicionar investimento": primeiro o tipo (os 11 do catálogo, com ícone e uma
  frase), depois os dados daquele tipo com a primeira operação. Um pedido só
  cria o investimento, a operação e o preço/saldo de hoje — nada fica pela
  metade se a rede cair no meio.

  Erro de campo (do domínio, aqui mesmo, ou do servidor em `details`) vai pro
  campo e o foco pula pro primeiro; o resto (rede, limite) aparece em cima do
  botão. Sessão vencida: quem usa já tirou a sessão, a gaveta só fecha.
*/

/** "Adicionar ação", "Adicionar ETF", "Adicionar título do Tesouro" */
export function verboAdicionar(classe: ClasseInvestimento): string {
  const singular = classeDoCatalogo(classe).singular;
  const nome = singular === singular.toUpperCase() ? singular : singular.charAt(0).toLowerCase() + singular.slice(1);
  return `Adicionar ${nome}`;
}

/** a ordem dos campos na tela, pra achar o primeiro com erro */
const ORDEM_DOS_CAMPOS = ["codigo", "nome", "subtipo", "emissor", "rende", "taxaPct", "vencimento", "rendeEm", "data", "quantidade", "preco", "custos", "valor", "hoje"];

export function focarPrimeiroErro(prefixo: string, erros: Erros) {
  const campo = ORDEM_DOS_CAMPOS.find((c) => erros[c]);
  if (!campo) return;
  const alvo =
    document.getElementById(`${prefixo}-${campo}`) ??
    // grupos de chips: o radio marcado, ou o primeiro
    document.querySelector<HTMLInputElement>(`input[name="${prefixo}-${campo}"]:checked`) ??
    document.querySelector<HTMLInputElement>(`input[name="${prefixo}-${campo}"]`);
  alvo?.focus();
}

interface Props {
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
  /** chegou escolhendo um tipo (no estado vazio): pula a escolha */
  classeInicial: ClasseInvestimento | null;
  hoje: string;
  criar: (novo: NovoInvestimento) => Promise<Investimento>;
  onCriado: (investimento: Investimento) => void;
}

export function DrawerAdicionar({ aberto, onAbertoChange, classeInicial, hoje, criar, onCriado }: Props) {
  const [rascunho, setRascunho] = useState<RascunhoInvestimento | null>(classeInicial ? rascunhoVazio(classeInicial, hoje) : null);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [classeAberta, setClasseAberta] = useState(classeInicial);
  const focoPendente = useRef(false);

  // abriu de novo com outro tipo escolhido lá fora: recomeça dele
  if (aberto && classeInicial !== classeAberta) {
    setClasseAberta(classeInicial);
    setRascunho(classeInicial ? rascunhoVazio(classeInicial, hoje) : null);
    setErros({});
    setErroGeral(null);
  }

  useEffect(() => {
    if (!focoPendente.current) return;
    focoPendente.current = false;
    focarPrimeiroErro("novo", erros);
  }, [erros]);

  function escolher(classe: ClasseInvestimento) {
    setRascunho(rascunhoVazio(classe, hoje));
    setErros({});
    setErroGeral(null);
  }

  function mudar(parcial: Partial<RascunhoInvestimento>) {
    setRascunho((r) => (r ? { ...r, ...parcial } : r));
    // o campo mexido perde o erro; os outros continuam até o próximo envio
    setErros((e) => {
      const sem = { ...e };
      for (const k of Object.keys(parcial)) delete sem[k];
      return sem;
    });
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!rascunho || enviando) return;
    const montado = montarNovo(rascunho, hoje);
    if (!montado.ok) {
      focoPendente.current = true;
      setErros(montado.erros);
      setErroGeral(null);
      return;
    }
    setEnviando(true);
    setErroGeral(null);
    try {
      const criado = await criar(montado.valor);
      onCriado(criado);
    } catch (erro) {
      if (ehSessaoVencida(erro)) return;
      const porCampo = errosDoServidor(erro);
      if (porCampo && Object.keys(porCampo).length > 0) {
        focoPendente.current = true;
        setErros(porCampo);
      }
      setErroGeral(mensagemDeErro(erro));
    } finally {
      setEnviando(false);
    }
  }

  const c = rascunho ? classeDoCatalogo(rascunho.classe) : null;

  return (
    <Drawer
      open={aberto}
      onOpenChange={onAbertoChange}
      title={rascunho ? verboAdicionar(rascunho.classe) : "Que tipo de investimento?"}
      description={
        rascunho
          ? c?.modo === "cotas"
            ? "O código, a compra e, se quiser, o preço de hoje."
            : c?.indexavel
              ? "O que é, como rende e a primeira aplicação."
              : "O nome, a primeira aplicação e, se quiser, o saldo de hoje."
          : "Escolha o tipo. Dá pra registrar quantos quiser, de tipos diferentes."
      }
      onOpenChangeComplete={(aberto) => {
        // fechou: a próxima abertura começa do zero
        if (!aberto) {
          setRascunho(classeInicial ? rascunhoVazio(classeInicial, hoje) : null);
          setErros({});
          setErroGeral(null);
        }
      }}
    >
      {!rascunho ? (
        <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
          {CATALOGO_CLASSES.map((classe, i) => (
            <li key={classe.slug} className="rise-in" style={staggerStyle(Math.min(i, 8))}>
              <button
                type="button"
                onClick={() => escolher(classe.slug)}
                className="press glow-card flex h-full w-full items-start gap-3 rounded-2xl border bg-card p-3 text-left outline-none hover:border-border-strong focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <SeloClasse classe={classe.slug} className="size-9 rounded-lg" />
                <span className="grid min-w-0">
                  <span className="font-extrabold tracking-tight">{classe.nome}</span>
                  <span className="text-xs text-pretty text-muted-foreground">{classe.descricao}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <form noValidate onSubmit={enviar} className="grid gap-6">
          <button
            type="button"
            onClick={() => setRascunho(null)}
            className="press -mt-2 inline-flex min-h-11 items-center gap-2 justify-self-start rounded-full px-2 text-sm font-bold text-ink-2 outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {c?.nome} · trocar o tipo
          </button>

          <FormInvestimento prefixo="novo" rascunho={rascunho} mudar={mudar} erros={erros} hoje={hoje} comOperacao />

          <div className="grid gap-3 border-t pt-5">
            {erroGeral && (
              <p role="alert" className="rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-pretty text-warn">
                {erroGeral}
              </p>
            )}
            <button type="submit" disabled={enviando} className={cn(ctaClasses("primary", "lg"), "w-full")}>
              {enviando ? "Salvando…" : "Adicionar à carteira"}
            </button>
          </div>
        </form>
      )}
    </Drawer>
  );
}

/** A frase do toast depois de adicionar. */
export function fraseDeAdicionado(inv: Investimento): string {
  return `${tituloDoInvestimento(inv)} entrou na sua carteira.`;
}
