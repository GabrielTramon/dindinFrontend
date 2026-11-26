import { Secao, TituloSecao } from "@/components/home/secao";
import { Reveal } from "@/components/motion/reveal";
import { XDraw } from "@/components/ui/drawn-icon";

/*
  O que o dindin não faz é parte do produto. Três cartões leves lado a lado
  (um embaixo do outro no celular), com o X num círculo warn. Os itens entram
  em cascata ao rolar e o X se desenha quando revelado.
*/

const ITENS = [
  {
    titulo: "Não exige cadastro.",
    texto: "O plano inteiro funciona sem conta e fica no seu navegador. A conta é opcional (e-mail e senha): serve pra baixar o PDF e guardar sua carteira de investimentos, e a senha fica protegida, nunca em texto.",
  },
  {
    titulo: "Não indica banco, corretora ou produto.",
    texto: "Por regulação e por princípio. Só a ordem certa e quanto vai pra cada coisa.",
  },
  {
    titulo: "Não pede pra lançar gasto todo dia.",
    texto: "Você responde uma vez e ajusta quando algo muda.",
  },
];

export function NaoFazemos() {
  return (
    <Secao labelledBy="nao-fazemos-titulo">
      <TituloSecao id="nao-fazemos-titulo">O que o dindin não faz</TituloSecao>

      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {ITENS.map((item, i) => (
          <Reveal
            as="li"
            i={i}
            key={item.titulo}
            className="rounded-3xl border border-border/70 bg-card/60 p-6"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-warn-soft">
              <XDraw className="size-5 text-warn" delay={i * 40} />
            </span>
            <h3 className="mt-4 text-lg font-extrabold tracking-tight">{item.titulo}</h3>
            <p className="mt-1.5 text-ink-2">{item.texto}</p>
          </Reveal>
        ))}
      </ul>
    </Secao>
  );
}
