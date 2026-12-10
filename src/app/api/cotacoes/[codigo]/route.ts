import type { NextRequest } from "next/server";
import { criarBuscaDeCotacao, GUARDAR_POR_SEGUNDOS, normalizarCodigo, type CorpoDaCotacao } from "@/lib/cotacao-b3";

/*
  GET /api/cotacoes/PETR4 — o preço e os fundamentos de uma ação da B3, pra
  calculadora de análise de ações preencher os campos. O token da brapi
  (BRAPI_TOKEN) só existe aqui no servidor; sem ele, a brapi só responde as
  ações de teste dela.

  Respostas: 200 com os DadosDaAcao e o histórico do gráfico (CorpoDaCotacao) · 400 { erro: "codigo-invalido" } ·
  404 { erro: "nao-achou" } · 503 { erro: "fora-do-ar" } (sem token, limite do
  plano, brapi fora do ar). A 200 fica no CDN pelo mesmo tempo que a brapi leva
  pra atualizar o preço: a mesma ação pedida por muita gente gasta um pedido só.
*/

const buscarCotacao = criarBuscaDeCotacao();

function responder(corpo: unknown, status: number, cache: string) {
  return Response.json(corpo, { status, headers: { "Cache-Control": cache } });
}

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/cotacoes/[codigo]">) {
  const { codigo: bruto } = await ctx.params;
  let texto = bruto;
  try {
    texto = decodeURIComponent(bruto);
  } catch {
    // "%" solto: o código não vale de qualquer jeito
  }
  const codigo = normalizarCodigo(texto);
  if (!codigo) return responder({ erro: "codigo-invalido" }, 400, "public, max-age=86400");

  const resultado = await buscarCotacao(codigo, { token: process.env.BRAPI_TOKEN });
  switch (resultado.tipo) {
    case "achou":
      return responder(
        { ...resultado.dados, historico: resultado.historico } satisfies CorpoDaCotacao,
        200,
        `public, max-age=60, s-maxage=${GUARDAR_POR_SEGUNDOS}, stale-while-revalidate=300`,
      );
    case "nao-achou":
      return responder({ erro: "nao-achou" }, 404, "public, max-age=300, s-maxage=3600");
    case "fora-do-ar":
      return responder({ erro: "fora-do-ar" }, 503, "no-store");
  }
}
