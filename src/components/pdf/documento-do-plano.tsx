import { Document, Font, Page, Path, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { Children, type ReactNode } from "react";
import { formatBRL } from "@/lib/format";
import type { ConteudoDoPdf, MetaDoPdf, PassoDoCaminho, PoteDoPdf } from "./conteudo-do-plano";

/*
  O PDF do plano, desenhado com @react-pdf/renderer (flexbox, fonte própria,
  vetor). Não é React DOM: nada aqui usa classe, token CSS nem componente da
  tela. Por isso as cores são os VALORES do tema claro do globals.css, num lugar
  só (CORES) — papel impresso é sempre claro. Mudou um token da marca? Mude aqui.

  A4 em pé. O conteúdo corre de uma página pra outra sozinho; título de seção
  nunca fica sozinho no pé da página (vai preso ao começo do conteúdo — ver
  Secao) e um bloco pequeno (um passo, uma dívida) não se parte no meio
  (wrap={false}). O rodapé com o número da página se repete em todas.
*/

/** Os tokens do tema claro (globals.css :root), pro papel. */
export const CORES = {
  papel: "#ffffff",
  fundo: "#faf9f4",
  tinta: "#15211b",
  tinta2: "#4a5a51",
  tinta3: "#66746b",
  primaria: "#0d6b4c",
  acento: "#e4efe9",
  trilho: "#e6e4d8",
  borda: "#d8d4c3",
  aviso: "#a34328",
  avisoSuave: "#f4e7e1",
} as const;

let fontesRegistradas: string | null = null;

/**
 * A Nunito estática (400, 700, 800) de `base` — a pasta public/fontes no
 * navegador ("https://site/fontes"), ou o caminho no disco nos testes. Uma vez
 * por base: o Font.register é global no react-pdf.
 */
export function registrarFontes(base: string): void {
  if (fontesRegistradas === base) return;
  Font.register({
    family: "Nunito",
    fonts: [
      { src: `${base}/nunito-400.ttf`, fontWeight: 400 },
      { src: `${base}/nunito-700.ttf`, fontWeight: 700 },
      { src: `${base}/nunito-800.ttf`, fontWeight: 800 },
    ],
  });
  // sem hifenização automática: o padrão parte palavras em português no lugar errado
  Font.registerHyphenationCallback((palavra) => [palavra]);
  fontesRegistradas = base;
}

const s = StyleSheet.create({
  pagina: {
    fontFamily: "Nunito",
    /* sem ligaduras: o "fi" da Nunito virava um glifo só e, copiado do PDF (ou
       lido por um leitor de tela), "ficam" saía "fcam" */
    fontFeatureSettings: { liga: false, clig: false },
    fontSize: 10,
    /* SEM lineHeight aqui: herdado da página, ele some com os textos de `render`
       (o número da página) no react-pdf 4.9. A altura de linha mora em cada estilo de texto. */
    color: CORES.tinta,
    backgroundColor: CORES.papel,
    paddingTop: 36,
    paddingBottom: 50,
    paddingHorizontal: 44,
  },
  cabecalho: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  marca: { flexDirection: "row", alignItems: "center", gap: 6 },
  palavraMarca: { fontSize: 17, fontWeight: 800, color: CORES.primaria, letterSpacing: -0.5 },
  geradoEm: { fontSize: 8.5, color: CORES.tinta3, textAlign: "right" },
  rotulo: { fontSize: 7.5, fontWeight: 700, letterSpacing: 0.9, textTransform: "uppercase", color: CORES.tinta3 },
  topo: { backgroundColor: CORES.acento, borderRadius: 14, padding: 20 },
  objetivo: { fontSize: 24, fontWeight: 800, letterSpacing: -0.4, lineHeight: 1.15, marginTop: 4 },
  linhaValor: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 12 },
  valor: { fontSize: 30, fontWeight: 800, color: CORES.primaria, lineHeight: 1 },
  subValor: { fontSize: 10, fontWeight: 700, color: CORES.tinta2, marginBottom: 3 },
  textoTopo: { fontSize: 10, lineHeight: 1.45, color: CORES.tinta2, marginTop: 6 },
  secao: { marginTop: 16 },
  tituloSecao: { fontSize: 13, fontWeight: 800, letterSpacing: -0.2, marginBottom: 8 },
  texto: { fontSize: 10, lineHeight: 1.45, color: CORES.tinta2 },
  forte: { fontWeight: 700, color: CORES.tinta },
  pequeno: { fontSize: 8.5, lineHeight: 1.4, color: CORES.tinta3 },
  linhaTabela: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 5,
    borderBottomWidth: 0.6,
    borderBottomColor: CORES.borda,
  },
  numero: { fontWeight: 800, textAlign: "right" },
  trilho: { height: 5, borderRadius: 3, backgroundColor: CORES.trilho, marginTop: 4, overflow: "hidden" },
  preenchimento: { height: 5, borderRadius: 3, backgroundColor: CORES.primaria },
  cartao: { borderWidth: 0.8, borderColor: CORES.borda, borderRadius: 12, padding: 14 },
  // o rodapé: textos fixos e absolutos, filhos diretos da página (se repetem em toda página)
  rodapeMarca: { position: "absolute", bottom: 24, left: 44, fontSize: 7.5, color: CORES.tinta3 },
  // texto com `render` é medido antes de ter conteúdo: precisa da largura toda (left + right)
  rodapePagina: { position: "absolute", bottom: 24, left: 44, right: 44, fontSize: 7.5, color: CORES.tinta3, textAlign: "right" },
  rodapeFio: { position: "absolute", bottom: 38, left: 44, right: 44, height: 0.6, backgroundColor: CORES.borda },
});

/** A marca do dindin: o "d" cujo ascendente sobe em degraus (a mesma geometria de brand/logo.tsx). */
function Marca() {
  return (
    <View style={s.marca}>
      <Svg viewBox="0 0 100 100" width={20} height={20}>
        <Rect x={58} y={6} width={17} height={90} rx={2} fill={CORES.primaria} />
        <Path d="M58 16 H45 V26 H34 V36 H23 V48 H58 Z" fill={CORES.primaria} />
        <Path
          fillRule="evenodd"
          fill={CORES.primaria}
          d="M42 96 C22.7 96 8 81.3 8 62 C8 42.7 22.7 28 42 28 L75 28 L75 96 Z M41 79 C50.9 79 58 71.9 58 62 C58 52.1 50.9 45 41 45 C31.1 45 24 52.1 24 62 C24 71.9 31.1 79 41 79 Z"
        />
      </Svg>
      <Text style={s.palavraMarca}>dindin</Text>
    </View>
  );
}

/*
  O título nunca fica sozinho no pé da página: ele vai num bloco que não se
  parte junto dos primeiros `juntoDoTitulo` filhos (cada um pequeno: um passo,
  uma linha, um cartão). O `minPresenceAhead` do react-pdf 4.9 não segura isso
  quando o que vem depois é um bloco wrap={false} — o título ficou órfão nos
  testes.
*/
function Secao({ titulo, juntoDoTitulo = 1, children }: { titulo: string; juntoDoTitulo?: number; children: ReactNode }) {
  const filhos = Children.toArray(children);
  return (
    <View style={s.secao}>
      <View wrap={false}>
        <Text style={s.tituloSecao}>{titulo}</Text>
        {filhos.slice(0, juntoDoTitulo)}
      </View>
      {filhos.slice(juntoDoTitulo)}
    </View>
  );
}

function Barra({ fracao }: { fracao: number }) {
  const largura = `${Math.max(0, Math.min(100, fracao * 100))}%`;
  return (
    <View style={s.trilho}>
      <View style={[s.preenchimento, { width: largura }]} />
    </View>
  );
}

function Topo({ topo }: { topo: ConteudoDoPdf["topo"] }) {
  return (
    <View style={s.topo}>
      <Text style={s.rotulo}>{topo.eyebrow}</Text>
      <Text style={s.objetivo}>{topo.objetivo}</Text>
      <View style={s.linhaValor}>
        <View>
          <Text style={[s.rotulo, { marginBottom: 4 }]}>{topo.rotuloValor}</Text>
          <Text style={s.valor}>{formatBRL(topo.valorMes)}</Text>
        </View>
        <Text style={s.subValor}>{topo.linhaValor}</Text>
      </View>
      {topo.alvo && <Text style={[s.textoTopo, s.forte]}>{topo.alvo}</Text>}
      {topo.tempo.map((linha, i) => (
        <Text key={i} style={[s.textoTopo, i === 0 ? s.forte : {}]}>
          {linha}
        </Text>
      ))}
      {topo.frase && <Text style={s.textoTopo}>{topo.frase}</Text>}
      {topo.vale && <Text style={[s.textoTopo, { fontWeight: 700, color: CORES.primaria }]}>{topo.vale}</Text>}
      {topo.decimo && <Text style={s.textoTopo}>{topo.decimo}</Text>}
    </View>
  );
}

function Passo({ passo, ultimo }: { passo: PassoDoCaminho; ultimo: boolean }) {
  const feito = passo.estado === "feito";
  const atual = passo.estado === "atual";
  return (
    <View wrap={false} style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ width: 14, alignItems: "center" }}>
        <View
          style={{
            width: atual ? 11 : 9,
            height: atual ? 11 : 9,
            marginTop: 3,
            borderRadius: 6,
            backgroundColor: feito || atual ? CORES.primaria : CORES.papel,
            borderWidth: feito || atual ? 0 : 1.5,
            borderColor: CORES.tinta3,
          }}
        />
        {!ultimo && <View style={{ width: 1.5, flexGrow: 1, minHeight: 14, backgroundColor: feito ? CORES.primaria : CORES.borda, marginVertical: 2 }} />}
      </View>
      <View style={{ flex: 1, paddingBottom: ultimo ? 0 : 8 }}>
        <Text style={{ fontSize: atual ? 11.5 : 10.5, fontWeight: atual ? 800 : 700, color: feito ? CORES.tinta2 : CORES.tinta }}>
          {passo.linha}
        </Text>
        {passo.quando !== "" && (
          <Text style={[s.pequeno, passo.alerta ? { color: CORES.aviso, fontWeight: 700 } : {}]}>{passo.quando}</Text>
        )}
      </View>
    </View>
  );
}

function Meta({ meta }: { meta: MetaDoPdf }) {
  return (
    <View wrap={false} style={s.cartao}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
        <Text style={{ fontSize: 12, fontWeight: 800 }}>{meta.nome}</Text>
        <Text style={s.texto}>
          <Text style={s.forte}>{formatBRL(meta.jaTem)}</Text> de {formatBRL(meta.valorAlvo)} · {meta.pct}%
        </Text>
      </View>
      <Barra fracao={meta.pct / 100} />
      <Text style={[s.texto, { marginTop: 8 }, meta.alerta ? { color: CORES.aviso, fontWeight: 700 } : s.forte]}>{meta.quando}</Text>
      <Text style={[s.texto, { marginTop: 2 }]}>{meta.como}</Text>
    </View>
  );
}

function Numeros({ numeros }: { numeros: ConteudoDoPdf["numeros"] }) {
  const coluna = (rotulo: string, valor: number, cor: string) => (
    <View style={{ flex: 1 }}>
      <Text style={s.rotulo}>{rotulo}</Text>
      <Text style={{ fontSize: 16, fontWeight: 800, color: cor, marginTop: 2 }}>{formatBRL(valor)}</Text>
    </View>
  );
  return (
    <View wrap={false}>
      <View style={[s.cartao, { flexDirection: "row", gap: 12 }]}>
        {coluna("Entra", numeros.entra, CORES.tinta)}
        {coluna("Sai", numeros.sai, CORES.tinta)}
        {coluna(numeros.sobra.rotulo, numeros.sobra.valor, numeros.sobra.rotulo === "Falta" ? CORES.aviso : CORES.primaria)}
      </View>
      {numeros.notas.map((nota, i) => (
        <Text key={i} style={[s.pequeno, { marginTop: 4 }]}>
          {nota}
        </Text>
      ))}
    </View>
  );
}

function Pote({ pote }: { pote: PoteDoPdf }) {
  return (
    <View wrap={false} style={{ paddingVertical: 6, borderBottomWidth: 0.6, borderBottomColor: CORES.borda }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
        <Text style={s.forte}>{pote.nome}</Text>
        <Text style={s.numero}>
          {formatBRL(pote.valor)}/mês <Text style={{ fontWeight: 700, color: CORES.tinta3 }}>· {pote.pct}%</Text>
        </Text>
      </View>
      <Barra fracao={pote.pct / 100} />
      {pote.rendimento && <Text style={[s.pequeno, { marginTop: 3 }]}>{pote.rendimento}</Text>}
      {pote.itens.map((item, i) => (
        <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 3, paddingLeft: 10 }}>
          <Text style={s.texto}>{item.nome}</Text>
          <Text style={s.texto}>
            {formatBRL(item.valor)} · {item.pct}%
          </Text>
        </View>
      ))}
    </View>
  );
}

/** a lista numerada como linhas soltas (não um View só): a Secao prende só a primeira ao título */
function linhasNumeradas(itens: string[]) {
  return itens.map((item, i) => (
    <View key={i} wrap={false} style={{ flexDirection: "row", gap: 8, marginBottom: 5 }}>
      <Text style={{ width: 14, fontWeight: 800, color: CORES.primaria }}>{i + 1}.</Text>
      <Text style={[s.texto, { flex: 1 }]}>{item}</Text>
    </View>
  ));
}

export function DocumentoDoPlano({ conteudo }: { conteudo: ConteudoDoPdf }) {
  const c = conteudo;
  return (
    <Document title={`${c.topo.objetivo} · dindin`} author="dindin" subject="Seu plano" language="pt-BR" creator="dindin" producer="dindin">
      <Page size="A4" style={s.pagina}>
        <View style={s.rodapeFio} fixed />
        <Text style={s.rodapeMarca} fixed>
          dindin · seu salário, com um plano
        </Text>
        <Text style={s.rodapePagina} fixed render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />

        <View style={s.cabecalho} fixed>
          <Marca />
          <Text style={s.geradoEm}>Plano gerado em {c.geradoEm}</Text>
        </View>

        <Topo topo={c.topo} />

        {c.caminho.length > 0 && (
          <Secao titulo="Seu caminho">
            {c.caminho.map((passo, i) => (
              <Passo key={i} passo={passo} ultimo={i === c.caminho.length - 1} />
            ))}
          </Secao>
        )}

        {c.meta && (
          <Secao titulo="Sua meta">
            <Meta meta={c.meta} />
          </Secao>
        )}

        <Secao titulo="Seu mês em números">
          <Numeros numeros={c.numeros} />
        </Secao>

        {c.corte && (
          <Secao titulo="Por onde cortar">
            {linhasNumeradas(c.corte.sugestoes)}
            <Text style={[s.texto, { marginTop: 4 }]}>{c.corte.metaTexto}</Text>
          </Secao>
        )}

        {/* o título vai com a linha "Sobram…" e o primeiro pote; a divisão longa (até 6 potes × 5 itens) quebra entre os potes */}
        {c.divisao && (
          <Secao titulo="Como dividir o que sobra" juntoDoTitulo={2}>
            <Text style={[s.pequeno, { marginBottom: 2 }]}>Sobram {formatBRL(c.divisao.base)} por mês pra dividir.</Text>
            {c.divisao.potes.slice(0, -1).map((pote, i) => (
              <Pote key={i} pote={pote} />
            ))}
            {/* o "Pra você" fecha os 100%: vai junto do último pote, nunca sozinho no topo da página seguinte */}
            <View wrap={false}>
              {c.divisao.potes.length > 0 && <Pote pote={c.divisao.potes[c.divisao.potes.length - 1]!} />}
              <View style={[s.linhaTabela, { borderBottomWidth: 0 }]}>
                <Text style={s.forte}>Pra você, sem culpa</Text>
                <Text style={s.numero}>
                  {formatBRL(c.divisao.livre.valor)}/mês <Text style={{ fontWeight: 700, color: CORES.tinta3 }}>· {c.divisao.livre.pct}%</Text>
                </Text>
              </View>
            </View>
          </Secao>
        )}

        {c.destino.length > 0 && (
          <Secao titulo="Pra onde vai o que você separa">
            {c.destino.map((d, i) => (
              <View key={i} wrap={false} style={[s.linhaTabela, { justifyContent: "flex-start" }]}>
                <Text style={{ width: 70, fontWeight: 800, color: CORES.primaria }}>{formatBRL(d.valor)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.forte}>{d.titulo}</Text>
                  <Text style={s.texto}>{d.descricao}</Text>
                </View>
              </View>
            ))}
          </Secao>
        )}

        <Secao titulo="Por que esse passo">
          <View wrap={false}>
            <Text style={s.forte}>{c.porque.titulo}</Text>
            <Text style={[s.texto, { marginTop: 2 }]}>{c.porque.texto}</Text>
          </View>
        </Secao>

        {c.dividas.length > 0 && (
          <Secao titulo="Dívidas">
            {c.dividas.map((d, i) => (
              <View key={i} wrap={false} style={s.linhaTabela}>
                <View style={{ flex: 1 }}>
                  <Text style={s.forte}>{d.nome}</Text>
                  <Text style={s.pequeno}>
                    {d.taxa} · <Text style={d.cara ? { color: CORES.aviso, fontWeight: 700 } : {}}>{d.classe}</Text>
                  </Text>
                </View>
                <View>
                  <Text style={s.numero}>{formatBRL(d.saldo)}</Text>
                  <Text style={[s.pequeno, { textAlign: "right" }]}>{formatBRL(d.jurosMes)}/mês de juros</Text>
                </View>
              </View>
            ))}
          </Secao>
        )}

        {c.gastos.itens.length > 0 && (
          <Secao titulo="Gastos fixos" juntoDoTitulo={2}>
            <Text style={[s.pequeno, { marginBottom: 2 }]}>{formatBRL(c.gastos.total)} por mês, do maior pro menor.</Text>
            {c.gastos.itens.map((g, i) => (
              <View key={i} wrap={false} style={s.linhaTabela}>
                <Text style={[s.texto, { flex: 1, color: CORES.tinta }]}>{g.nome}</Text>
                <Text style={[s.texto, { width: 34, textAlign: "right" }]}>{g.pct}%</Text>
                <Text style={[s.numero, { width: 80 }]}>{formatBRL(g.valor)}</Text>
              </View>
            ))}
          </Secao>
        )}

        {c.passos.length > 0 && (
          <Secao titulo="Próximos passos">
            {linhasNumeradas(c.passos)}
          </Secao>
        )}

        <View wrap={false} style={{ marginTop: 14, paddingTop: 7, borderTopWidth: 0.6, borderTopColor: CORES.borda }}>
          <Text style={[s.pequeno, { lineHeight: 1.5 }]}>{c.aviso}</Text>
        </View>
      </Page>
    </Document>
  );
}
