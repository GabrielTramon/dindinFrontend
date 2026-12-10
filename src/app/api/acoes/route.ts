import { connection } from "next/server";
import { baixarListaDeAcoes, GUARDAR_LISTA_POR_SEGUNDOS } from "@/lib/acoes-b3";

/*
  GET /api/acoes — a lista das ações da B3 ({ codigo, nome }[]), pra
  calculadora de análise de ações achar a ação pelo nome. A brapi é
  consultada no máximo uma vez por dia (cache de dados do Next) e a resposta
  fica um dia no CDN e uma hora no navegador.

  `connection()`: a rota roda no pedido, nunca no build — uma brapi fora do ar
  na hora do build não pode virar a lista guardada.
*/

export async function GET() {
  await connection();
  const lista = await baixarListaDeAcoes({ token: process.env.BRAPI_TOKEN });
  if (!lista) return Response.json({ erro: "fora-do-ar" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return Response.json(lista, {
    headers: {
      "Cache-Control": `public, max-age=3600, s-maxage=${GUARDAR_LISTA_POR_SEGUNDOS}, stale-while-revalidate=3600`,
    },
  });
}
