import fs from "node:fs";
import path from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { beforeAll, describe, expect, it } from "vitest";
import { conteudoDoPlano } from "./conteudo-do-plano";
import { dadosDoPlano, FERIAS, PERFIL_COM_META, PERFIL_NO_VERMELHO, POTES_CHEIOS } from "./planos-de-exemplo";
import { DocumentoDoPlano, registrarFontes } from "./documento-do-plano";

/*
  O PDF de verdade, gerado em Node com a mesma Nunito de public/fontes: sai um
  arquivo PDF válido, com páginas, pro plano normal e pro de corte. (O que vai
  escrito nele é testado em conteudo-do-plano.test.ts.)

  Pra olhar o resultado: PDF_SAIDA=<pasta> yarn test documento-do-plano — os
  arquivos ficam lá.
*/

beforeAll(() => {
  registrarFontes(path.resolve(__dirname, "../../../public/fontes"));
});

async function gerar(nome: string, dados: ReturnType<typeof dadosDoPlano>): Promise<Buffer> {
  const buffer = await renderToBuffer(DocumentoDoPlano({ conteudo: conteudoDoPlano(dados) }));
  const saida = process.env.PDF_SAIDA;
  if (saida) fs.writeFileSync(path.join(saida, nome), buffer);
  return buffer;
}

const paginas = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length;

describe("o PDF do plano", () => {
  it("o plano com meta, potes e dívida vira um PDF válido", async () => {
    const pdf = await gerar("plano.pdf", dadosDoPlano(PERFIL_COM_META, [FERIAS]));
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(paginas(pdf)).toBeGreaterThanOrEqual(1);
    // a fonte do site vai embutida (subconjunto), não a Helvetica padrão
    expect(pdf.toString("latin1")).toMatch(/Nunito/);
  }, 30_000);

  it("com o máximo de potes e itens (6 × 5), a divisão quebra entre os potes e o PDF sai inteiro", async () => {
    const dados = dadosDoPlano(PERFIL_COM_META, POTES_CHEIOS);
    const pdf = await gerar("cheio.pdf", dados);
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(paginas(pdf)).toBeGreaterThanOrEqual(2);
    expect(conteudoDoPlano(dados).divisao!.potes).toHaveLength(6);
  }, 30_000);

  it("o plano de corte também", async () => {
    const pdf = await gerar("corte.pdf", dadosDoPlano(PERFIL_NO_VERMELHO));
    expect(pdf.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(paginas(pdf)).toBeGreaterThanOrEqual(1);
  }, 30_000);
});
