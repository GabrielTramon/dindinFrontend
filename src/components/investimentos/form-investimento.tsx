"use client";

import { ChipsRadio } from "@/components/onboarding/chips";
import {
  CASAS_PRECO,
  SUBTIPOS,
  SUBTIPO_SEM_TAXA,
  classeDoCatalogo,
  formatarPreco,
  type DiasQueRende,
  type Indexador,
} from "@/domain";
import { formatBRL } from "@/lib/format";
import { BlocoDoFormulario, CampoData, CampoDecimal, CampoDinheiro, CampoTexto } from "./campos";
import { indexadorDo, temComoRende, totalDigitado, type ComoRende, type Erros, type RascunhoInvestimento } from "./formulario";

/*
  Os campos de um investimento, conforme o tipo. Serve pra adicionar (com a
  primeira operação e o preço/saldo de hoje) e pra editar (só os dados). Quem
  usa guarda o rascunho e os erros; aqui só se desenha e se avisa a mudança.

  Nenhum campo vem preenchido com taxa: o app não sugere quanto um
  investimento rende. Os exemplos de código são de mentira (ABCD3).
*/

const COMO_RENDE: readonly { value: ComoRende; label: string }[] = [
  { value: "cdi", label: "% do CDI" },
  { value: "prefixado", label: "Prefixado" },
  { value: "ipca", label: "IPCA +" },
  { value: "selic", label: "Selic +" },
  { value: "saldo", label: "Vou informar o saldo" },
];

/* "Em que dias rende?" (pedido do dono, 27/11/2026). Dia útil vem marcado: é o
   jeito do CDB, da LCI e do Tesouro. Quem rende todo dia marca o outro. */
const DIAS: readonly { value: DiasQueRende; label: string }[] = [
  { value: "uteis", label: "Só em dia útil" },
  { value: "corridos", label: "Todo dia, até fim de semana" },
];

const DICA_DOS_DIAS: Record<DiasQueRende, string> = {
  uteis: "Segunda a sexta, sem feriado. É o comum em CDB, LCI, LCA e Tesouro.",
  corridos: "Rende no sábado, no domingo e no feriado também. No ano, dá praticamente o mesmo; muda o dia em que cresce.",
};

/** a frase que diz que ninguém precisa digitar o saldo: a taxa (e o índice oficial) faz a conta */
const ATUALIZA_SOZINHO: Record<Indexador, string> = {
  prefixado: "O valor se atualiza sozinho, pela taxa. Você não precisa informar o saldo.",
  cdi: "O valor se atualiza sozinho, pelo CDI oficial do Banco Central. Você não precisa informar o saldo.",
  selic: "O valor se atualiza sozinho, pela Selic oficial do Banco Central. Você não precisa informar o saldo.",
  ipca: "O valor se atualiza sozinho, pelo IPCA oficial do Banco Central. Você não precisa informar o saldo.",
};

interface Props {
  /** prefixo dos ids dos campos ("novo", "editar") — o foco do primeiro erro usa `${prefixo}-${campo}` */
  prefixo: string;
  rascunho: RascunhoInvestimento;
  mudar: (parcial: Partial<RascunhoInvestimento>) => void;
  erros: Erros;
  hoje: string;
  /** adicionar: mostra a primeira operação e o preço/saldo de hoje */
  comOperacao: boolean;
}

/** O campo da taxa, que muda de cara com o indexador. */
function CampoTaxa({ prefixo, indexador, rascunho, mudar, erro }: { prefixo: string; indexador: Indexador } & Pick<Props, "rascunho" | "mudar"> & { erro?: string }) {
  const comum = { id: `${prefixo}-taxaPct`, value: rascunho.taxaPct, onChange: (v: number | undefined) => mudar({ taxaPct: v }), erro, casas: 4 };
  switch (indexador) {
    case "cdi":
      return <CampoDecimal {...comum} label="Quanto do CDI" sufixo="% do CDI" placeholder="0" dica="Está no contrato: 100%, 110%, 95%…" />;
    case "prefixado":
      return <CampoDecimal {...comum} label="Taxa contratada" sufixo="% ao ano" placeholder="0,00" />;
    case "ipca":
      return <CampoDecimal {...comum} label="Taxa contratada" prefixo="IPCA +" sufixo="% ao ano" placeholder="0,00" negativo />;
    case "selic":
      return (
        <CampoDecimal
          {...comum}
          label="Adicional (opcional)"
          prefixo="Selic +"
          sufixo="% ao ano"
          placeholder="0,00"
          negativo
          dica="Costuma ser bem pequeno. Se não souber, deixe vazio."
        />
      );
  }
}

export function FormInvestimento({ prefixo, rascunho, mudar, erros, hoje, comOperacao }: Props) {
  const c = classeDoCatalogo(rascunho.classe);
  const id = (campo: string) => `${prefixo}-${campo}`;
  const subtipos = SUBTIPOS[rascunho.classe];
  const indexador = indexadorDo(rascunho);
  const poupanca = rascunho.subtipo === SUBTIPO_SEM_TAXA;
  // sem taxa contratada, o valor de hoje vem do saldo: renda fixa em "vou informar o saldo"
  // (ou poupança) e os tipos sem taxa. O Tesouro sempre tem taxa (vem do título): nunca pede saldo aqui.
  const semTaxa = c.modo === "valor" && rascunho.classe !== "tesouro" && indexador === undefined;
  const total = totalDigitado(rascunho.quantidade, rascunho.preco, rascunho.custos, "compra");

  return (
    <div className="grid gap-5">
      {c.modo === "cotas" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            id={id("codigo")}
            label="Código"
            value={rascunho.codigo}
            onChange={(v) => mudar({ codigo: v })}
            placeholder={c.exemploCodigo}
            maxLength={12}
            maiusculas
            erro={erros.codigo}
          />
          <CampoTexto
            id={id("nome")}
            label="Nome (opcional)"
            value={rascunho.nome}
            onChange={(v) => mudar({ nome: v })}
            placeholder="Como você chama"
            maxLength={60}
            erro={erros.nome}
          />
        </div>
      )}

      {c.identificador === "nome" && (
        <CampoTexto
          id={id("nome")}
          label="Nome"
          value={rascunho.nome}
          onChange={(v) => mudar({ nome: v })}
          placeholder={rascunho.classe === "previdencia" ? "Ex.: previdência da empresa" : "Como você chama esse investimento"}
          maxLength={60}
          erro={erros.nome}
        />
      )}

      {subtipos && (
        <div className="grid gap-2">
          <p id={id("subtipo-rotulo")} className="eyebrow">
            {rascunho.classe === "tesouro" ? "Título" : c.identificador === "subtipo" ? "Tipo" : "Tipo (opcional)"}
          </p>
          <ChipsRadio
            name={id("subtipo")}
            label={rascunho.classe === "tesouro" ? "Título" : "Tipo"}
            options={subtipos.map((s) => ({ value: s.slug, label: s.nome }))}
            value={rascunho.subtipo}
            onChange={(v) => mudar({ subtipo: v })}
            invalid={Boolean(erros.subtipo)}
            describedBy={erros.subtipo ? id("subtipo-msg") : undefined}
          />
          {erros.subtipo && (
            <p id={id("subtipo-msg")} className="text-sm font-semibold text-warn">
              {erros.subtipo}
            </p>
          )}
        </div>
      )}

      {rascunho.classe === "renda_fixa" && !poupanca && (
        <CampoTexto
          id={id("emissor")}
          label="Quem emitiu (opcional)"
          value={rascunho.emissor}
          onChange={(v) => mudar({ emissor: v })}
          placeholder="O banco ou a empresa"
          maxLength={60}
          erro={erros.emissor}
        />
      )}

      {c.indexavel && !poupanca && (
        <BlocoDoFormulario titulo="Como rende">
          {temComoRende(rascunho.classe) && (
            <div className="grid gap-2">
              <ChipsRadio
                name={id("rende")}
                label="Como rende"
                options={COMO_RENDE}
                value={rascunho.rende}
                onChange={(v) => mudar({ rende: v })}
                invalid={Boolean(erros.rende)}
                describedBy={erros.rende ? id("rende-msg") : undefined}
              />
              {erros.rende && (
                <p id={id("rende-msg")} className="text-sm font-semibold text-warn">
                  {erros.rende}
                </p>
              )}
            </div>
          )}
          {rascunho.classe === "tesouro" && indexador === undefined && (
            <p className="text-sm text-muted-foreground">Escolha o título acima: a taxa depende dele.</p>
          )}
          {indexador !== undefined && (
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoTaxa prefixo={prefixo} indexador={indexador} rascunho={rascunho} mudar={mudar} erro={erros.taxaPct} />
              <CampoData
                id={id("vencimento")}
                label={rascunho.classe === "tesouro" ? "Vencimento" : "Vencimento (opcional)"}
                value={rascunho.vencimento}
                onChange={(v) => mudar({ vencimento: v })}
                erro={erros.vencimento}
              />
            </div>
          )}
          {indexador !== undefined && rascunho.classe !== "tesouro" && (
            <div className="grid gap-2">
              <p id={id("rendeEm-rotulo")} className="eyebrow">
                Em que dias rende?
              </p>
              <ChipsRadio
                name={id("rendeEm")}
                label="Em que dias rende?"
                options={DIAS}
                value={rascunho.rendeEm}
                onChange={(v) => mudar({ rendeEm: v })}
                invalid={Boolean(erros.rendeEm)}
                describedBy={id("rendeEm-msg")}
              />
              <p id={id("rendeEm-msg")} className={erros.rendeEm ? "text-sm font-semibold text-warn" : "text-sm text-pretty text-muted-foreground"}>
                {erros.rendeEm ?? DICA_DOS_DIAS[rascunho.rendeEm]}
              </p>
            </div>
          )}
          {indexador !== undefined && (
            <p className="rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-pretty text-accent-foreground">
              {ATUALIZA_SOZINHO[indexador]}
              {rascunho.classe === "tesouro" && " Título do Tesouro rende nos dias úteis."}
            </p>
          )}
          {temComoRende(rascunho.classe) && rascunho.rende === "saldo" && (
            <p className="text-sm text-pretty text-muted-foreground">
              Sem a taxa, o valor de hoje é o saldo que você informar (do extrato ou do app do banco).
            </p>
          )}
        </BlocoDoFormulario>
      )}

      {comOperacao && c.modo === "cotas" && (
        <BlocoDoFormulario titulo="A compra">
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoData id={id("data")} label="Data" value={rascunho.data} onChange={(v) => mudar({ data: v })} max={hoje} erro={erros.data} />
            <CampoDecimal
              id={id("quantidade")}
              label="Quantidade"
              value={rascunho.quantidade}
              onChange={(v) => mudar({ quantidade: v })}
              casas={c.casasQuantidade}
              placeholder="0"
              erro={erros.quantidade}
            />
            <CampoDecimal
              id={id("preco")}
              label="Preço de cada"
              prefixo="R$"
              value={rascunho.preco}
              onChange={(v) => mudar({ preco: v })}
              casas={CASAS_PRECO}
              placeholder="0,00"
              erro={erros.preco}
            />
            <CampoDinheiro
              id={id("custos")}
              label="Taxas (opcional)"
              value={rascunho.custos}
              onChange={(v) => mudar({ custos: v })}
              erro={erros.custos}
              dica="Corretagem e emolumentos, se teve"
            />
          </div>
          {total !== null && (
            <p className="rounded-xl bg-accent px-4 py-3 text-sm font-bold text-accent-foreground tnum">
              Total da compra: {formatBRL(total, { centavos: true })}
            </p>
          )}
        </BlocoDoFormulario>
      )}

      {comOperacao && c.modo === "valor" && (
        <BlocoDoFormulario titulo="A aplicação">
          <div className="grid gap-4 sm:grid-cols-2">
            <CampoData id={id("data")} label="Data" value={rascunho.data} onChange={(v) => mudar({ data: v })} max={hoje} erro={erros.data} />
            <CampoDinheiro id={id("valor")} label="Valor aplicado" value={rascunho.valor} onChange={(v) => mudar({ valor: v })} erro={erros.valor} />
          </div>
          <p className="text-sm text-pretty text-muted-foreground">
            Aplicou mais de uma vez? Registre a primeira aqui e as outras depois, cada uma na sua data.
          </p>
        </BlocoDoFormulario>
      )}

      {comOperacao && (c.modo === "cotas" || semTaxa) && (
        <BlocoDoFormulario titulo={c.modo === "cotas" ? "Preço de hoje (opcional)" : "Saldo de hoje (opcional)"}>
          {c.modo === "cotas" ? (
            <CampoDecimal
              id={id("hoje")}
              label="Quanto vale cada uma hoje"
              prefixo="R$"
              value={rascunho.hoje}
              onChange={(v) => mudar({ hoje: v })}
              casas={CASAS_PRECO}
              placeholder={rascunho.preco !== undefined ? formatarPreco(rascunho.preco).replace(/^R\$\s?/, "") : "0,00"}
              erro={erros.hoje}
              dica="Sem ele, a carteira usa o preço da compra até você atualizar."
            />
          ) : (
            <CampoDinheiro
              id={id("hoje")}
              label="Quanto tem hoje"
              value={rascunho.hoje}
              onChange={(v) => mudar({ hoje: v })}
              erro={erros.hoje}
              dica="O saldo do extrato. Sem ele, a carteira mostra o valor aplicado, sem rendimento."
            />
          )}
        </BlocoDoFormulario>
      )}
    </div>
  );
}
