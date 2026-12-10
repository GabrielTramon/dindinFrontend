import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { CalculadoraAnaliseAcao } from "@/components/calculadoras/analise-acao/calculadora-analise";
import { juroReal, REGUA } from "@/components/calculadoras/analise-acao/nota";
import { FONTE_DA_COTACAO, NOME_DO_PILAR, VEREDITOS } from "@/components/calculadoras/analise-acao/textos";
import { CtaLink } from "@/components/layout/cta-link";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageTransition } from "@/components/motion/page-transition";
import { staggerStyle } from "@/components/motion/stagger";
import { criarBuscaDeJuros } from "@/lib/juros-bcb";

/*
  /calculadoras/analise-de-acoes — a calculadora aberta, sem conta e sem
  salvar nada, como a de juros compostos. A página monta a moldura e o texto
  (estáticos, indexáveis); a conta mora no cliente (<CalculadoraAnaliseAcao />).

  "Como a nota é feita" lê os números de REGUA (nota.ts): mudou uma régua, o
  texto da página muda junto. O veredito é sobre os números dos campos
  (digitados ou trazidos pela busca do código), nunca sobre a empresa: o
  dindin não recomenda ação. "Os números da busca" diz de onde eles vêm.

  O CDI e a inflação de 12 meses (a régua do ROE e do DY) são lidos no
  Banco Central aqui no servidor, e a página é refeita uma vez por dia
  (`revalidate`). Se o Banco Central falhar numa dessas vezes, em produção a
  página joga o erro: o Next segue servindo a última versão boa e tenta de
  novo no próximo acesso. No build e no `next dev`, segue sem os números (os
  campos ficam vazios e a conta usa a régua fixa), pra não travar nada.
*/

// um dia, em segundos (precisa ser literal: o Next lê no build)
export const revalidate = 86400;

const buscarJuros = criarBuscaDeJuros();

export const metadata: Metadata = {
  title: "Calculadora de análise de ações",
  description:
    "Dê uma nota de 0 a 100 a uma ação do Brasil ou dos EUA com o preço, o P/L, o ROE, a dívida e o dividend yield. Busque pelo nome ou pelo código da B3, ou digite os números e veja a nota de cada pilar, os pontos fortes e os alertas. Grátis e sem cadastro.",
  alternates: { canonical: "/calculadoras/analise-de-acoes" },
};

const { pl, roe, divida, dy, tendencia, veredito } = REGUA;
const fmt = (n: number) => n.toLocaleString("pt-BR");

export default async function CalculadoraAnaliseDeAcoesPage() {
  const juros = await buscarJuros();
  const emProducao = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
  if ((!juros.cdi || !juros.ipca) && emProducao) {
    // na revalidação, o erro mantém a página de ontem (com os números de ontem) no ar
    throw new Error("Banco Central sem o CDI ou a inflação: a página fica com a versão anterior.");
  }
  const cdi = juros.cdi?.valor ?? null;
  const real = cdi !== null && juros.ipca ? juroReal(cdi, juros.ipca.valor) : null;

  return (
    <>
      <SiteHeader />
      <PageTransition>
        <main className="flex-1 py-10 sm:py-16">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 sm:gap-12 sm:px-6">
            <header className="grid max-w-2xl gap-3">
              <p className="eyebrow rise-in-blur text-primary" style={staggerStyle(0)}>
                Calculadora
              </p>
              <h1
                className="rise-in-blur text-4xl font-extrabold tracking-tight text-balance sm:text-5xl"
                style={staggerStyle(1)}
              >
                Análise de ações
              </h1>
              <p className="rise-in-blur text-lg text-pretty text-ink-2" style={staggerStyle(2)}>
                Busque uma ação da B3 pelo nome ou pelo código, ou digite o preço e os indicadores de uma ação do Brasil ou dos
                EUA, e veja uma nota de 0 a 100: o desconto do preço, o P/L, o ROE e a saúde financeira. Nada aqui é
                salvo.
              </p>
            </header>

            <CalculadoraAnaliseAcao juros={juros} />

            <section aria-labelledby="como-a-nota" className="grid max-w-3xl gap-5 border-t pt-10">
              <h2 id="como-a-nota" className="text-2xl font-extrabold tracking-tight">
                Como a nota é feita
              </h2>
              <p className="text-ink-2">
                Quatro pilares de {REGUA.maximoPorPilar} pontos. Entre a nota cheia e o zero, a nota anda em linha reta.
              </p>
              <dl className="grid gap-5">
                <div className="grid gap-1">
                  <dt className="font-extrabold">{NOME_DO_PILAR.desconto}</dt>
                  <dd className="text-pretty text-ink-2">
                    Onde o preço está entre a máxima e a mínima do período: na mínima vale tudo, na máxima, nada. Mas o
                    desconto só vale inteiro com P/L e ROE bons, e na proporção deles abaixo disso: ação barata com
                    prejuízo pode estar barata por um motivo. O período vai de 30 dias a toda a história; nos longos,
                    lembre que empresa que cresce vive perto da máxima, e a que encolhe, perto da mínima.
                  </dd>
                </div>
                <div className="grid gap-1">
                  <dt className="font-extrabold">{NOME_DO_PILAR.preco}</dt>
                  <dd className="grid gap-2 text-pretty text-ink-2">
                    <span>
                      P/L entre {pl.ideal.de} e {pl.ideal.ate} leva a nota cheia. Acima de {pl.ideal.ate}, perde 1 ponto
                      por unidade e zera em {pl.zeraEm}. Abaixo de {pl.ideal.de} leva {pl.abaixoDoIdeal}, com alerta: P/L
                      muito baixo costuma vir de um lucro que não se repete. Negativo (prejuízo) zera.
                    </span>
                    <span>
                      O P/L é uma foto do lucro dos últimos 12 meses. Quando a busca traz o lucro dos anos anteriores, a
                      nota confere se ele se sustenta: o lucro de agora é comparado com a média dos{" "}
                      {REGUA.lucro.anosNaMedia} anos fechados antes. Abaixo da média, o P/L vale a mesma proporção (lucro
                      30% abaixo, P/L valendo 70%), e cada ano de prejuízo nessa média tira a parte dele. Acima da média,
                      nada sobe. Sem esse histórico (ação dos EUA, ação digitada à mão ou quando a fonte não tem), o P/L
                      vale como está, e a nota avisa.
                    </span>
                  </dd>
                </div>
                <div className="grid gap-1">
                  <dt className="font-extrabold">{NOME_DO_PILAR.eficiencia}</dt>
                  <dd className="grid gap-2 text-pretty text-ink-2">
                    <span>
                      O ROE é comparado com o CDI, o que a renda fixa paga sem o risco da bolsa. ROE igual ao CDI vale
                      metade do pilar: a empresa só empata com a renda fixa. Com {roe.premioSobreOCdi} pontos a mais que o
                      CDI, vale tudo
                      {cdi !== null && (
                        <>
                          {" "}
                          (hoje, com o CDI em {fmt(cdi)}%: {fmt(cdi)}% vale metade e {fmt(cdi + roe.premioSobreOCdi)}%
                          vale tudo)
                        </>
                      )}
                      . Negativo zera. Acima de {roe.alertaAcima}% vem um alerta: pode ser patrimônio pequeno ou lucro
                      pontual.
                    </span>
                    <span>Sem o CDI, vale a régua fixa: {roe.cheioEm}% ou mais leva a nota cheia.</span>
                  </dd>
                </div>
                <div className="grid gap-1">
                  <dt className="font-extrabold">{NOME_DO_PILAR.saude}</dt>
                  <dd className="grid gap-2 text-pretty text-ink-2">
                    <span>
                      Duas metades. A dívida: até {fmt(divida.cheioAte)}x o EBITDA (ou caixa sobrando) leva a metade
                      cheia, que cai até zerar em {fmt(divida.zeraEm)}x.
                    </span>
                    <span>
                      No foco em dividendos, a outra metade é o Dividend Yield, comparado com o juro real (o CDI
                      descontada a inflação dos últimos 12 meses): o dividendo costuma crescer com a inflação, junto com
                      o lucro, e o CDI não. DY igual ao juro real ou mais leva tudo
                      {real !== null && real > 0 && <> (hoje, {fmt(Math.round(real * 10) / 10)}%)</>}, com alerta acima de{" "}
                      {dy.alertaAcima}%. Sem o CDI e a inflação, vale a régua fixa de {dy.cheioEm}%.
                    </span>
                    <span>
                      No foco em valorização, a outra metade é a tendência do preço no período: subir{" "}
                      {tendencia["30d"]}% em 30 dias, {tendencia["3m"]}% em 3 meses ou {tendencia["1a"]}% em 1 ano leva
                      tudo; cair o mesmo tanto zera. Em 5 anos, 10 anos e toda a história conta a média ao ano:{" "}
                      {tendencia["10a"]}% ao ano leva tudo (em 10 anos, é quadruplicar).
                    </span>
                    <span>Em banco e seguradora a dívida sai, e a outra metade vale o pilar inteiro.</span>
                  </dd>
                </div>
              </dl>
              <p className="text-pretty text-ink-2">
                O veredito sai da soma: até {veredito.aguardarDesde - 1}, {VEREDITOS.evitar.nome}; de{" "}
                {veredito.aguardarDesde} a {veredito.boaDesde - 1}, {VEREDITOS.aguardar.nome}; de {veredito.boaDesde} pra
                cima, {VEREDITOS.boa.nome}. Com esse corte, uma empresa com prejuízo nunca chega a{" "}
                {VEREDITOS.boa.nome.toLowerCase()}, por melhor que esteja o resto.
              </p>
              <p className="text-pretty text-ink-2">
                Campo opcional vazio vale 0 na parte dele: falta de informação nunca aumenta a nota.
              </p>
            </section>

            <section aria-labelledby="numeros-da-busca" className="grid max-w-3xl gap-4">
              <h2 id="numeros-da-busca" className="text-2xl font-extrabold tracking-tight">
                Os números da busca
              </h2>
              <ul className="grid list-disc gap-2 pl-5 text-pretty text-ink-2">
                <li>
                  Preço, mínima e máxima de 30 dias e de 3 meses: os negócios de cada dia na B3, com até 30 minutos de
                  atraso. Em 1 ano, a mínima e a máxima das últimas 52 semanas. Em 5 anos, 10 anos e toda a história,
                  as de cada semana, quando a fonte tem; toda a história começa no primeiro pregão que ela guarda.
                </li>
                <li>
                  A valorização já conta os proventos pagos no período. O gráfico mostra o preço do dia (ou da semana),
                  corrigido só pelos desdobramentos, então ele pode subir menos que a valorização.
                </li>
                <li>
                  P/L, ROE e DY são dos últimos 12 meses. A Dívida Líquida/EBITDA é a dívida total menos o caixa,
                  dividida pelo EBITDA.
                </li>
                <li>
                  O lucro de cada ano e o dos últimos 12 meses (a soma dos 4 últimos trimestres) vêm dos balanços que a
                  empresa publica, quando a fonte tem.
                </li>
                <li>
                  O CDI (ao ano) e a inflação dos últimos 12 meses (IPCA) vêm do Banco Central e são atualizados uma
                  vez por dia. Eles não dependem da busca: valem também pra quem digita os números.
                </li>
                <li>
                  A fonte é a{" "}
                  <a
                    href={FONTE_DA_COTACAO.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-foreground underline underline-offset-2"
                  >
                    {FONTE_DA_COTACAO.nome}
                  </a>
                  , que reúne dados públicos. O que ela não tiver fica em branco pra você preencher, e todo número
                  pode ser trocado antes da nota.
                </li>
              </ul>
            </section>

            <section aria-labelledby="o-que-nao-faz" className="grid max-w-3xl gap-4">
              <h2 id="o-que-nao-faz" className="text-2xl font-extrabold tracking-tight">
                O que a nota não vê
              </h2>
              <ul className="grid list-disc gap-2 pl-5 text-pretty text-ink-2">
                <li>Notícias, o setor, a gestão e o que a empresa pode lucrar daqui pra frente.</li>
                <li>Se os números dos campos, digitados ou buscados, estão certos e atualizados: confira antes.</li>
                <li>
                  Quanto da sua carteira faz sentido pôr numa ação só. A nota é uma régua pra comparar números, não uma
                  recomendação de compra ou venda.
                </li>
              </ul>
            </section>

            <section
              aria-labelledby="analise-plano"
              className="mesh-panel halo-border grid gap-4 rounded-3xl bg-accent p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-8"
            >
              <div className="grid gap-1">
                <h2 id="analise-plano" className="text-xl font-extrabold tracking-tight">
                  Quanto dá pra investir por mês?
                </h2>
                <p className="text-ink-2">
                  Responda 9 perguntas e veja o que pagar primeiro, quanto guardar e quanto sobra pra você.
                </p>
              </div>
              <CtaLink href="/plano" transitionTypes={["nav-forward"]} className="group/cta">
                Montar meu plano
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 transition-[translate] duration-(--duration-base) ease-out-expo group-hover/cta:translate-x-1 motion-reduce:transition-none"
                />
              </CtaLink>
            </section>
          </div>
        </main>
        <SiteFooter />
      </PageTransition>
    </>
  );
}
