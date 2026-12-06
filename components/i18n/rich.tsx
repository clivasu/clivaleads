import { Fragment } from "react";

// Texto com trechos em **negrito** vindos do dicionário de traduções.
export function Rich({ text, className = "font-medium" }: { text: string; className?: string }) {
  return (
    <>
      {text.split("**").map((part, i) => (i % 2 ? <b key={i} className={className}>{part}</b> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

// Texto com quebras de linha ("\n") vindas do dicionário.
export function Lines({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, i) => <Fragment key={i}>{i > 0 && <br />}{line}</Fragment>)}
    </>
  );
}
