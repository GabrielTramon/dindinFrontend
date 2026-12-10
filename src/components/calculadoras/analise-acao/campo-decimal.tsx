"use client";

import { useRef } from "react";
import { sanearDigitacao } from "@/lib/decimal";
import { cn } from "@/lib/utils";

/*
  Um número com vírgula (preço, P/L, ROE…) com a caixa dos campos da
  calculadora de juros (a do TextField md) e uma linha embaixo: a ajuda ou,
  quando há, o erro (o mesmo id vai no aria-describedby).

  `negativo`: o campo aceita número negativo. O teclado decimal do celular
  (inputMode="decimal") não tem o sinal de menos no iPhone, então a caixa ganha
  um botão "±" que troca o sinal; no teclado físico, o "-" digitado também vale.
*/

interface CampoDecimalProps {
  id: string;
  label: string;
  value: string;
  onChange: (texto: string) => void;
  ajuda: string;
  erro?: string;
  sufixo?: string;
  negativo?: boolean;
  placeholder?: string;
  className?: string;
}

export function CampoDecimal({
  id,
  label,
  value,
  onChange,
  ajuda,
  erro,
  sufixo,
  negativo = false,
  placeholder = "0",
  className,
}: CampoDecimalProps) {
  const input = useRef<HTMLInputElement>(null);
  const ajudaId = `${id}-ajuda`;
  const ehNegativo = value.startsWith("-");

  function trocarSinal() {
    onChange(ehNegativo ? value.slice(1) : `-${value}`);
    input.current?.focus();
  }

  return (
    <div className={cn("grid min-w-0 content-start gap-2", className)}>
      <label htmlFor={id} className="eyebrow">
        {label}
      </label>
      <div
        className={cn(
          "flex h-14 min-w-0 items-center gap-2 rounded-2xl border border-input bg-card px-4 transition-[border-color,box-shadow] duration-(--duration-base) ease-out-expo motion-reduce:transition-none",
          "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
          "has-aria-invalid:border-warn has-aria-invalid:focus-within:ring-warn",
          negativo && "pl-1.5",
        )}
      >
        {negativo && (
          <button
            type="button"
            onClick={trocarSinal}
            aria-label={`Número negativo em ${label}`}
            aria-pressed={ehNegativo}
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold text-ink-2 outline-none transition-colors duration-(--duration-base) hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring motion-reduce:transition-none",
              ehNegativo && "bg-accent text-accent-foreground",
            )}
          >
            ±
          </button>
        )}
        <input
          ref={input}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(sanearDigitacao(e.target.value, { negativo }))}
          aria-describedby={ajudaId}
          aria-invalid={erro ? true : undefined}
          className="w-0 min-w-0 flex-1 bg-transparent text-xl font-extrabold tracking-tight text-foreground tnum outline-none placeholder:text-ink-3"
        />
        {sufixo && (
          <span aria-hidden="true" className="shrink-0 text-base font-bold text-ink-2">
            {sufixo}
          </span>
        )}
      </div>
      <p id={ajudaId} className={cn("text-sm text-pretty", erro ? "font-bold text-warn" : "text-ink-2")}>
        {erro ?? ajuda}
      </p>
    </div>
  );
}
