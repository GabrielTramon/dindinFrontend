import { ChevronDown } from "lucide-react";
import { Secao, TituloSecao } from "@/components/home/secao";

/*
  details/summary nativos: abre e fecha sem JS, funciona antes da hidratação.
  Cada pergunta é um cartão leve que acende a borda quando aberto. A altura
  anima onde o navegador suporta ::details-content (details-anim); o chevron
  gira com mola num círculo que fica verde aberto, e a resposta sobe ao entrar
  (enter-up). O mesmo desenho dos detalhes da tela do plano.
*/

const PERGUNTAS = [
  {
    pergunta: "É grátis mesmo?",
    resposta:
      "Sim. O plano é e vai continuar grátis. No futuro pode existir uma versão com recursos a mais, mas o que existe hoje não vai pra trás de pagamento.",
  },
  {
    pergunta: "Preciso criar conta?",
    resposta:
      "Não. O plano inteiro funciona sem conta: o resultado aparece na hora e fica salvo no seu navegador. A conta é opcional e grátis, com e-mail e senha: serve pra baixar o PDF do plano e pra guardar sua carteira de investimentos.",
  },
  {
    pergunta: "Vocês dizem onde investir?",
    resposta:
      "Não. O dindin não recomenda produto, banco ou corretora — isso é atividade regulada e não é o nosso papel. O que a gente faz é mostrar a ordem certa e quanto vai pra cada degrau.",
  },
  {
    pergunta: "Meus dados vão pra onde?",
    resposta:
      "Suas respostas e seu plano ficam só no seu navegador. Se limpar o histórico, eles somem — e você refaz em 2 minutos. Se criar a conta, a gente guarda o seu e-mail, a senha protegida (nunca em texto) e os investimentos que você registrar — e dá pra baixar ou excluir tudo quando quiser.",
  },
];

export function Faq() {
  return (
    <Secao labelledBy="faq-titulo">
      <TituloSecao id="faq-titulo">Perguntas frequentes</TituloSecao>

      <div className="mt-8 grid max-w-3xl gap-3">
        {PERGUNTAS.map((item) => (
          <details
            key={item.pergunta}
            className="group details-anim rounded-2xl border border-border/70 bg-card/60 px-5 transition-[background-color,border-color,box-shadow] duration-(--duration-base) open:border-primary/30 open:bg-card open:shadow-card motion-reduce:transition-none"
          >
            <summary className="press -mx-2 flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-2 py-3 font-bold outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
              {item.pergunta}
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-[background-color,color] duration-(--duration-base) group-open:bg-accent group-open:text-primary">
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 transition-[rotate] duration-(--duration-enter) ease-spring group-open:rotate-180 motion-reduce:transition-none"
                />
              </span>
            </summary>
            <p className="enter-up pb-5 text-ink-2">{item.resposta}</p>
          </details>
        ))}
      </div>
    </Secao>
  );
}
