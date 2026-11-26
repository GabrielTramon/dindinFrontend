"use client";

import { useState, type ChangeEvent, type ReactNode } from "react";
import { MoneyInput } from "@/components/onboarding/money-input";
import { TextField } from "@/components/ui/text-field";
import { DATA_MINIMA } from "@/domain";
import { formatarDecimal, lerDecimal, sanearDigitacao } from "@/lib/decimal";
import { cn } from "@/lib/utils";

/*
  Os campos dos formulários de investimento. Cada um mostra a mensagem de erro
  embaixo, ligada ao campo (aria-describedby + aria-invalid), e uma dica
  opcional. As mensagens vêm do schema do domínio — as mesmas que a API manda
  em `details`.
*/

export function MensagemDoCampo({ id, erro, dica }: { id: string; erro?: string; dica?: ReactNode }) {
  if (erro) {
    return (
      <p id={id} className="text-sm font-semibold text-pretty text-warn">
        {erro}
      </p>
    );
  }
  if (!dica) return null;
  return (
    <p id={id} className="text-sm text-pretty text-muted-foreground">
      {dica}
    </p>
  );
}

interface Base {
  id: string;
  label: string;
  erro?: string;
  dica?: ReactNode;
  className?: string;
}

export function CampoTexto({
  id,
  label,
  erro,
  dica,
  className,
  value,
  onChange,
  placeholder,
  maxLength,
  maiusculas,
}: Base & { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; maiusculas?: boolean }) {
  const mensagem = `${id}-msg`;
  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <TextField
        id={id}
        label={label}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        autoCapitalize={maiusculas ? "characters" : "sentences"}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(maiusculas ? e.target.value.toUpperCase() : e.target.value)}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro || dica ? mensagem : undefined}
      />
      <MensagemDoCampo id={mensagem} erro={erro} dica={dica} />
    </div>
  );
}

/**
 * Número com casas decimais em pt-BR (quantidade, preço de uma unidade, taxa).
 * O texto é da pessoa enquanto ela digita ("0,000" fica "0,000"); sai do campo
 * e ele volta formatado. Valor trocado de fora (limpar o formulário) reescreve o texto.
 */
export function CampoDecimal({
  id,
  label,
  erro,
  dica,
  className,
  value,
  onChange,
  casas,
  prefixo,
  sufixo,
  placeholder,
  negativo,
}: Base & {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  casas: number;
  prefixo?: string;
  sufixo?: string;
  placeholder?: string;
  negativo?: boolean;
}) {
  const formatar = (v: number | undefined) => (v === undefined ? "" : formatarDecimal(v, casas));
  const [texto, setTexto] = useState(() => formatar(value));
  const [valorDoTexto, setValorDoTexto] = useState(value);
  // o valor mudou por fora (não foi a digitação daqui): o texto acompanha
  if (value !== valorDoTexto) {
    setValorDoTexto(value);
    setTexto(formatar(value));
  }

  const mensagem = `${id}-msg`;
  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <div className="grid min-w-0 gap-2">
        <label htmlFor={id} className="eyebrow">
          {label}
        </label>
        <div className="flex h-14 min-w-0 items-center gap-2 rounded-2xl border border-input bg-card px-5 transition-[border-color,box-shadow] duration-(--duration-base) ease-out-expo focus-within:border-ring focus-within:ring-3 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background has-aria-invalid:border-warn has-aria-invalid:focus-within:ring-warn motion-reduce:transition-none">
          {prefixo && (
            <span aria-hidden="true" className="shrink-0 text-xl font-bold text-ink-2">
              {prefixo}
            </span>
          )}
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={texto}
            placeholder={placeholder}
            onChange={(e) => {
              const digitado = sanearDigitacao(e.target.value, { negativo });
              const lido = lerDecimal(digitado, { negativo });
              setTexto(digitado);
              setValorDoTexto(lido);
              onChange(lido);
            }}
            onBlur={() => setTexto(formatar(valorDoTexto))}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro || dica ? mensagem : undefined}
            className="w-0 min-w-0 flex-1 bg-transparent text-2xl font-extrabold tracking-tight text-foreground tnum outline-none placeholder:text-ink-3"
          />
          {sufixo && (
            <span aria-hidden="true" className="shrink-0 text-sm font-bold text-ink-2">
              {sufixo}
            </span>
          )}
        </div>
      </div>
      <MensagemDoCampo id={mensagem} erro={erro} dica={dica} />
    </div>
  );
}

/** Reais com centavos, digitados da direita pra esquerda (como no app do banco). */
export function CampoDinheiro({
  id,
  label,
  erro,
  dica,
  className,
  value,
  onChange,
}: Base & { value: number | undefined; onChange: (v: number | undefined) => void }) {
  const mensagem = `${id}-msg`;
  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <MoneyInput
        id={id}
        label={label}
        size="md"
        centavos
        value={value}
        onChange={onChange}
        invalid={Boolean(erro)}
        describedBy={erro || dica ? mensagem : undefined}
      />
      <MensagemDoCampo id={mensagem} erro={erro} dica={dica} />
    </div>
  );
}

/** Data do calendário ("AAAA-MM-DD"), com o seletor nativo do aparelho. Nada depois de `max`. */
export function CampoData({
  id,
  label,
  erro,
  dica,
  className,
  value,
  onChange,
  max,
}: Base & { value: string; onChange: (v: string) => void; max?: string }) {
  const mensagem = `${id}-msg`;
  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <TextField
        id={id}
        label={label}
        type="date"
        value={value}
        min={DATA_MINIMA}
        max={max}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro || dica ? mensagem : undefined}
        className="[&_input]:min-h-11 [&_input]:[color-scheme:light] dark:[&_input]:[color-scheme:dark]"
      />
      <MensagemDoCampo id={mensagem} erro={erro} dica={dica} />
    </div>
  );
}

/** Um título de bloco dentro do formulário ("A compra", "Como rende"). */
export function BlocoDoFormulario({ titulo, children, className }: { titulo: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("grid min-w-0 gap-4 border-t pt-5", className)}>
      <legend className="float-left mb-1 w-full text-base font-extrabold tracking-tight">{titulo}</legend>
      {children}
    </fieldset>
  );
}
