"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { staggerStyle } from "@/components/motion/stagger";
import {
  caminhoDoPlano,
  cartaoDaMeta,
  gerarPlano,
  respostaDoPlano,
  tiposDeVale,
  validarPerfil,
  type Perfil,
} from "@/domain";
import type { DadosDoPlanoPdf } from "@/lib/pdf";
import { readJSON, STORAGE_KEYS, subscribeStorage } from "@/lib/storage";
import { AbasDoPlano, type AbaDoPlano } from "./abas-do-plano";
import { BarraFinal } from "./barra-final";
import { DetalhesPlano } from "./detalhes-plano";
import { Divisor } from "./divisor";
import { JaGuardado } from "./ja-guardado";
import { EstadoVazio } from "./estado-vazio";
import { Resposta, RespostaDeCorte } from "./resposta";
import { SeuVale } from "./seu-vale";
import { SimuladorTempo } from "./simulador-tempo";
import { Skeleton } from "./skeleton";
import { usarOrganizacao } from "./usar-organizacao";
import { usarEscolhaDeRitmo } from "./usar-ritmo";

/*
  Compõe a tela do plano. O perfil só existe no navegador, então a leitura
  passa por useSyncExternalStore: no servidor e durante a hidratação o
  snapshot é "carregando" (esqueleto); logo depois o cliente relê o
  localStorage e troca pelo plano — sem mismatch e sem setState em efeito.
  O snapshot é a string serializada do perfil: primitiva, logo estável
  entre renders. Sem perfil válido, mostra o caminho pra responder.
*/

const SEM_PERFIL = "";

function lerPerfilSerializado(): string {
  const bruto = readJSON<unknown>(STORAGE_KEYS.perfil, null);
  return bruto === null ? SEM_PERFIL : JSON.stringify(bruto);
}

function snapshotDoServidor(): undefined {
  return undefined;
}

type Leitura = { carregando: true; perfil: null } | { carregando: false; perfil: Perfil | null };

function usePerfilSalvo(): Leitura {
  // Outra aba pode refazer o plano; o evento `storage` avisa esta.
  const serializado = useSyncExternalStore<string | undefined>(
    subscribeStorage,
    lerPerfilSerializado,
    snapshotDoServidor,
  );

  return useMemo<Leitura>(() => {
    if (serializado === undefined) return { carregando: true, perfil: null };
    if (serializado === SEM_PERFIL) return { carregando: false, perfil: null };
    const r = validarPerfil(JSON.parse(serializado));
    return { carregando: false, perfil: r.ok ? r.perfil : null };
  }, [serializado]);
}

/*
  Uma coluna no celular (max-w-xl): o cartão da resposta, as abas (Dividir ·
  Simular · Detalhes) e o bloco final (PDF e ajustes). Em lg, duas: à esquerda
  o cartão, preso no topo (só em tela alta, pra ele nunca ficar cortado),
  enquanto a direita rola.
*/
export function Resultado() {
  const { carregando, perfil } = usePerfilSalvo();

  return (
    <div className="mx-auto w-full max-w-xl px-4 sm:px-6 lg:max-w-5xl">
      {carregando ? <Skeleton /> : perfil ? <PlanoCompleto perfil={perfil} /> : <EstadoVazio />}
    </div>
  );
}

const COLUNAS =
  "space-y-8 sm:space-y-10 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-12 lg:space-y-0";
const ESQUERDA = "lg:tall:sticky lg:tall:top-24";
const DIREITA = "min-w-0 space-y-8 sm:space-y-10";

function PlanoCompleto({ perfil }: { perfil: Perfil }) {
  // "hoje" congela na montagem: o mês do cartão e o dos marcos saem da mesma data
  const [hoje] = useState(() => new Date());
  /*
    A escolha manual do "Guardar" já faz parte do perfil, e o motor a limita ao
    teto do piso: um valor gravado antes do teto existir (ex.: 1.323 com teto
    1.173) já sai do plano no teto, então o cartão do topo e o divisor leem o
    mesmo aporte.
  */
  // com a data, o 13º (quando a pessoa usa) entra nos prazos
  const plano = useMemo(() => gerarPlano(perfil, { hoje }), [perfil, hoje]);
  const uso = usarOrganizacao(plano);
  const ritmo = usarEscolhaDeRitmo(perfil, plano, uso, hoje);
  const { grupos } = uso;

  /*
    Os marcos e a projeção da meta que eles usaram — a ÚNICA projeção da meta
    da tela: o caminho, "Sua meta" (detalhes) e, no degrau 4, o cartão leem a
    mesma. O que o plano guarda só vira meta no degrau de metas; e se o próprio
    "Guardar" já conta na meta, ele já está na soma dos potes (ver
    `projetarMetaDoPlano`).
  */
  const caminho = useMemo(
    () => caminhoDoPlano(plano, { meta: perfil.meta, grupos, hoje }),
    [plano, perfil.meta, grupos, hoje],
  );
  const { marcos } = caminho;
  // a meta à vista, com a MESMA projeção do caminho
  const cartaoMeta = useMemo(
    () => (perfil.meta && caminho.meta ? cartaoDaMeta(perfil.meta, caminho.meta, hoje) : null),
    [perfil.meta, caminho.meta, hoje],
  );
  // no degrau 4 é o tempo do cartão; antes, a segunda linha dele ("Liberdade financeira em 4 meses")
  const projecaoMeta = caminho.meta?.projecao ?? null;

  const resposta = useMemo(
    () =>
      respostaDoPlano(plano, {
        meta: perfil.meta,
        projecaoMeta,
        simulacoes: ritmo.simulacoes,
        grupos,
        hoje,
      }),
    [plano, perfil.meta, projecaoMeta, ritmo.simulacoes, grupos, hoje],
  );

  // o PDF diz o mesmo que a tela: leva a resposta, o caminho e a meta já calculados aqui
  const entradaPdf = useMemo<DadosDoPlanoPdf>(
    () => ({ perfil, plano, grupos, organizacao: uso.organizacao, resposta, marcos, cartaoMeta, hoje }),
    [perfil, plano, grupos, uso.organizacao, resposta, marcos, cartaoMeta, hoje],
  );

  // a aba aberta; "Por quê?" e os outros atalhos pros detalhes trocam pra "detalhes"
  const [aba, setAba] = useState<AbaDoPlano>("dividir");
  const comAbas = resposta.modo === "plano";

  const detalhes = (
    <DetalhesPlano
      plano={plano}
      resposta={resposta}
      grupos={grupos}
      metaNoCaminho={caminho.meta}
      ativo={!comAbas || aba === "detalhes"}
      onPedirAba={() => setAba("detalhes")}
    />
  );

  return (
    <div className={COLUNAS}>
      <div className={ESQUERDA}>
        <div className="enter-up" style={staggerStyle(0)}>
          {resposta.modo === "plano" ? (
            <Resposta
              resposta={resposta}
              onEscolherRitmo={ritmo.escolher}
              // no degrau 4 o alvo do passo é a própria meta, que a barra dela já mostra
              mostrarAlvo={!(cartaoMeta && plano.degrau === 4)}
              marcos={marcos}
              meta={cartaoMeta}
            />
          ) : (
            <RespostaDeCorte resposta={resposta} />
          )}
        </div>
      </div>

      <div className={DIREITA}>
        <div className="enter-up" style={staggerStyle(1)}>
          {resposta.modo === "plano" ? (
            <AbasDoPlano
              aba={aba}
              onAba={setAba}
              paineis={{
                dividir: (
                  <div className="space-y-8">
                    <Divisor plano={plano} perfil={perfil} uso={uso} ritmo={ritmo} />
                    {/* o vale à vista: quanto paga das contas e quem paga cada uma (só com vale) */}
                    {tiposDeVale(perfil.beneficios).length > 0 && perfil.gastosFixos.length > 0 && (
                      <div className="border-t border-border/60 pt-8">
                        <SeuVale plano={plano} perfil={perfil} />
                      </div>
                    )}
                    {perfil.meta && perfil.guardado > 0 && (
                      <div className="border-t border-border/60 pt-8">
                        <JaGuardado plano={plano} perfil={perfil} />
                      </div>
                    )}
                  </div>
                ),
                simular: (
                  <SimuladorTempo
                    plano={plano}
                    valorDoPlano={resposta.valorMes}
                    taxaDoGuardar={grupos.find((g) => g.doSistema)?.rendimentoMensal}
                  />
                ),
                detalhes,
              }}
            />
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-ink-2">{resposta.semDivisor}</p>
              <h2 className="pt-2 text-lg font-extrabold tracking-tight">Detalhes do plano</h2>
              {detalhes}
            </div>
          )}
        </div>
        <div className="enter-up" style={staggerStyle(2)}>
          <BarraFinal entradaPdf={entradaPdf} />
        </div>
      </div>
    </div>
  );
}
