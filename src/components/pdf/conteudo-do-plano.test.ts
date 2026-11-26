import { describe, expect, it } from "vitest";
import type { Marco } from "@/domain";
import { AVISO_DO_PDF, conteudoDoPlano, nomeDoArquivoPdf, passoDoCaminho } from "./conteudo-do-plano";
import { dadosDoPlano, FERIAS, PERFIL_COM_META, PERFIL_NO_VERMELHO } from "./planos-de-exemplo";

/*
  O conteúdo do PDF lê o que a tela já calculou. Aqui os dados são montados
  com as MESMAS funções que a tela do resultado usa (resultado.tsx), e os
  testes conferem que o PDF repete o que elas disseram — sem fixar frase do
  motor, que muda com o produto.
*/

const marco = (m: Partial<Marco>): Marco => ({
  id: "caras",
  rotulo: "Cartão quitado",
  meses: 3,
  mes: "fev 2027",
  mesExtenso: "fevereiro de 2027",
  estado: "atual",
  semPrazo: false,
  ...m,
});

describe("um passo do caminho, como a tela escreve", () => {
  it("o prazo colado no nome e o mês embaixo", () => {
    expect(passoDoCaminho(marco({}))).toEqual({
      linha: "Cartão quitado em 3 meses",
      quando: "até fevereiro de 2027",
      estado: "atual",
      alerta: false,
    });
    expect(passoDoCaminho(marco({ meses: 14 })).linha).toBe("Cartão quitado em 1 ano e 2 meses");
    expect(passoDoCaminho(marco({ meses: 0 })).linha).toBe("Cartão quitado este mês");
  });

  it("feito, sem prazo e depois de um passo sem prazo", () => {
    expect(passoDoCaminho(marco({ estado: "feito" }))).toMatchObject({ linha: "Cartão quitado", quando: "feito", alerta: false });
    expect(passoDoCaminho(marco({ meses: null, semPrazo: true }))).toMatchObject({
      linha: "Cartão quitado",
      quando: "sem prazo nesse ritmo",
      alerta: true,
    });
    expect(passoDoCaminho(marco({ meses: null, estado: "depois" }))).toMatchObject({ quando: "depois do passo de antes", alerta: false });
  });
});

describe("o plano no PDF", () => {
  const dados = dadosDoPlano(PERFIL_COM_META, [FERIAS]);
  const c = conteudoDoPlano(dados);

  it("o topo é o cartão da tela: objetivo, quanto separar e a % do que sobra", () => {
    if (dados.resposta.modo !== "plano") throw new Error("esperava um plano");
    expect(c.topo).toMatchObject({
      eyebrow: dados.resposta.eyebrow,
      objetivo: dados.resposta.objetivo,
      rotuloValor: "Separe por mês",
      valorMes: dados.resposta.valorMes,
      linhaValor: dados.resposta.pctTexto,
      frase: dados.resposta.fecho,
    });
  });

  it("o caminho tem um passo por marco, cada um com o nome do marco", () => {
    expect(c.caminho).toHaveLength(dados.marcos.length);
    c.caminho.forEach((passo, i) => expect(passo.linha.startsWith(dados.marcos[i]!.rotulo)).toBe(true));
  });

  it("a meta é a do cartão da tela", () => {
    expect(c.meta).toMatchObject({ nome: dados.cartaoMeta!.nome, valorAlvo: 8000, pct: dados.cartaoMeta!.pct });
  });

  it("os números do mês fecham com o resumo do plano", () => {
    const { resumo } = dados.plano;
    expect(c.numeros).toMatchObject({ entra: resumo.renda + resumo.beneficios, sai: resumo.custoTotal });
    expect(c.numeros.sobra).toEqual({ rotulo: "Sobra", valor: resumo.excedente });
  });

  it("a divisão traz cada pote com a %, o rendimento e os itens, e o que fica livre", () => {
    const ferias = c.divisao!.potes.find((p) => p.nome === "Férias")!;
    expect(ferias).toMatchObject({ valor: 150, rendimento: "Rende 0,80% ao mês" });
    expect(ferias.itens).toEqual([expect.objectContaining({ nome: "Passagem", valor: 100 })]);
    const soma = c.divisao!.potes.reduce((s, p) => s + p.pct, 0) + c.divisao!.livre.pct;
    expect(soma).toBe(100);
  });

  it("o 'pra onde vai' soma exatamente o que o topo manda separar", () => {
    if (c.destino.length === 0) return;
    expect(c.destino.reduce((s, d) => s + d.valor, 0)).toBe(c.topo.valorMes);
  });

  it("dívidas, gastos (do maior pro menor, % fechando 100), passos e o aviso", () => {
    expect(c.dividas).toEqual([expect.objectContaining({ saldo: 1800, cara: true, classe: "cara" })]);
    expect(c.gastos.itens.map((g) => g.valor)).toEqual([650, 110, 99.9, 60]);
    expect(c.gastos.itens.reduce((s, g) => s + g.pct, 0)).toBe(100);
    expect(c.passos).toEqual(dados.plano.proximosPassos);
    expect(c.corte).toBeNull();
    expect(c.aviso).toBe(AVISO_DO_PDF);
  });
});

describe("o vale no PDF", () => {
  it("o selo do topo é o da tela, e sem vale ele não aparece", () => {
    const comVale = dadosDoPlano({ ...PERFIL_COM_META, beneficios: [{ tipo: "alimentacao", valor: 600 }] });
    if (comVale.resposta.modo !== "plano") throw new Error("esperava um plano");
    expect(comVale.resposta.vale).toBeTruthy();
    expect(conteudoDoPlano(comVale).topo.vale).toBe(comVale.resposta.vale);
    expect(conteudoDoPlano(dadosDoPlano(PERFIL_COM_META)).topo.vale).toBeNull();
  });
});

describe("o plano de corte no PDF", () => {
  const dados = dadosDoPlano(PERFIL_NO_VERMELHO);
  const c = conteudoDoPlano(dados);

  it("o topo é o do corte, sem caminho, meta nem divisão", () => {
    if (dados.resposta.modo !== "corte") throw new Error("esperava o plano de corte");
    expect(c.topo).toMatchObject({
      objetivo: dados.resposta.objetivo,
      rotuloValor: "Corte por mês",
      valorMes: dados.resposta.valorMes,
      tempo: [dados.resposta.linhaFalta],
      frase: dados.resposta.frase,
    });
    expect(c.caminho).toEqual([]);
    expect(c.meta).toBeNull();
    expect(c.divisao).toBeNull();
    expect(c.destino).toEqual([]);
  });

  it("diz quanto falta e por onde cortar", () => {
    expect(c.numeros.sobra.rotulo).toBe("Falta");
    expect(c.corte?.sugestoes.length).toBeGreaterThan(0);
    expect(c.corte?.metaTexto).toBe(dados.plano.corte?.metaTexto);
  });
});

describe("o arquivo", () => {
  it("o nome leva a data do Brasil: 23h30 em São Paulo ainda é o mesmo dia", () => {
    expect(nomeDoArquivoPdf(new Date("2026-11-27T02:30:00.000Z"))).toBe("dindin-plano-2026-11-26.pdf");
  });
});
