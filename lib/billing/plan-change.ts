// Conta da troca de plano: quanto sai hoje, já com o desconto do que a pessoa
// pagou e ainda não usou. Função pura (tests/unit/plan-change.test.ts).

export interface PreviewInvoice {
  amount_due: number;
  lines: {
    data: {
      amount: number;
      parent?: {
        subscription_item_details?: { proration?: boolean } | null;
        invoice_item_details?: { proration?: boolean } | null;
      } | null;
    }[];
  };
}

export interface PlanChangeSummary {
  chargeCents: number; // novo plano, do dia de hoje até a próxima renovação
  creditCents: number; // desconto do plano atual (parte paga e não usada)
  adjustCents: number; // cupom ou saldo na conta (negativo = desconto)
  dueCents: number;    // o que sai hoje
}

export function summarizePlanChange(inv: PreviewInvoice): PlanChangeSummary {
  const isProration = (l: PreviewInvoice["lines"]["data"][number]) =>
    Boolean(l.parent?.subscription_item_details?.proration || l.parent?.invoice_item_details?.proration);
  const lines = inv.lines.data.filter(isProration);
  const sum = (xs: typeof lines) => xs.reduce((s, l) => s + l.amount, 0);
  const chargeCents = sum(lines.filter((l) => l.amount > 0));
  const creditCents = -sum(lines.filter((l) => l.amount < 0)) || 0;
  // Se a prévia trouxer também a próxima mensalidade, o valor de hoje é só o
  // ajuste entre os planos.
  const onlyProration = lines.length === inv.lines.data.length;
  const dueCents = onlyProration ? Math.max(0, inv.amount_due) : Math.max(0, chargeCents - creditCents);
  // Crédito maior que a cobrança (plano menor) não é "ajuste": sobra para depois.
  const expected = Math.max(0, chargeCents - creditCents);
  return { chargeCents, creditCents, adjustCents: dueCents - expected, dueCents };
}
