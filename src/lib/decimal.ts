/*
  Números com casas decimais digitados em pt-BR: a quantidade de cotas, o preço
  de uma unidade, a taxa contratada. A vírgula é o decimal ("32,15",
  "0,00012345", "1.234,5"), mas o ponto também vale quando não pode ser milhar
  ("0.5", "32.15") — é o jeito de quem copia o número de um app em inglês.

  Regra do ponto sem vírgula: mais de um ponto é milhar ("1.000.000"); um ponto
  só é decimal, a não ser que venha seguido de exatamente 3 dígitos depois de um
  número que não é zero ("1.234" é mil duzentos e trinta e quatro; "0.123" é
  zero vírgula cento e vinte e três).
*/

/** O texto digitado → número; undefined quando ainda não é número ("", ",", "abc"). */
export function lerDecimal(texto: string, opts: { negativo?: boolean } = {}): number | undefined {
  const bruto = texto.trim();
  const negativo = opts.negativo === true && /^[-−]/.test(bruto);
  const limpo = bruto.replace(/[^\d.,]/g, "");
  if (!/\d/.test(limpo)) return undefined;

  let normalizado: string;
  if (limpo.includes(",")) {
    // pt-BR: a última vírgula é o decimal; pontos e vírgulas antes dela são milhar
    const ultima = limpo.lastIndexOf(",");
    normalizado = `${limpo.slice(0, ultima).replace(/[.,]/g, "")}.${limpo.slice(ultima + 1).replace(/[.,]/g, "")}`;
  } else {
    const pontos = limpo.split(".").length - 1;
    if (pontos === 0) normalizado = limpo;
    else if (pontos > 1) normalizado = limpo.replace(/\./g, "");
    else {
      const [inteira = "", fracao = ""] = limpo.split(".");
      const pareceMilhar = fracao.length === 3 && inteira !== "" && Number(inteira) !== 0;
      normalizado = pareceMilhar ? `${inteira}${fracao}` : `${inteira || "0"}.${fracao}`;
    }
  }
  const n = Number(normalizado);
  if (!Number.isFinite(n)) return undefined;
  return negativo ? -n : n;
}

/** Número → texto pt-BR com até `casas` casas, sem zeros sobrando ("1.234,5"). */
export function formatarDecimal(valor: number, casas: number): string {
  return valor.toLocaleString("pt-BR", { maximumFractionDigits: casas });
}

/** O que fica no campo enquanto a pessoa digita: só dígitos, ponto e vírgula (e o sinal, se aceita). */
export function sanearDigitacao(texto: string, opts: { negativo?: boolean } = {}): string {
  const sinal = opts.negativo && /^\s*[-−]/.test(texto) ? "-" : "";
  return sinal + texto.replace(/[^\d.,]/g, "");
}
