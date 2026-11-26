import type { DadosDoPlanoPdf } from "@/components/pdf/conteudo-do-plano";

export type { DadosDoPlanoPdf } from "@/components/pdf/conteudo-do-plano";

/*
  O PDF do plano, gerado NO NAVEGADOR: o plano continua sem sair dele (as frases
  de privacidade do site seguem verdadeiras). A conta só libera o botão — quem
  confere a sessão no servidor, antes de chegar aqui, é o BotaoPdf.

  A biblioteca (@react-pdf/renderer, com o motor de layout e o leitor de fonte)
  é pesada e só serve neste toque: entra por import dinâmico, fora do pacote
  da página. A fonte é a Nunito estática de public/fontes.

  O conteúdo sai de `conteudoDoPlano` (o que a tela já calculou, com as frases
  da tela) e o desenho de `DocumentoDoPlano`.
*/

export interface PdfGerado {
  arquivo: Blob;
  /** "dindin-plano-2026-11-26.pdf" */
  nome: string;
}

export async function gerarPdfDoPlano(dados: DadosDoPlanoPdf): Promise<PdfGerado> {
  const [{ pdf }, { DocumentoDoPlano, registrarFontes }, { conteudoDoPlano }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("@/components/pdf/documento-do-plano"),
    import("@/components/pdf/conteudo-do-plano"),
  ]);
  registrarFontes(`${window.location.origin}/fontes`);
  const conteudo = conteudoDoPlano(dados);
  // chamado como função (não tem hook): devolve o próprio <Document>, que é o que o pdf() quer
  const arquivo = await pdf(DocumentoDoPlano({ conteudo })).toBlob();
  return { arquivo, nome: conteudo.nomeDoArquivo };
}
