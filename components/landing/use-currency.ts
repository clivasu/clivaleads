"use client";

import { useSyncExternalStore } from "react";
import { CURRENCY_COOKIE, isCurrency, type Currency } from "@/lib/currency";

// Moeda do visitante, pelo cookie que o proxy grava conforme o país. A página
// do site é estática: ela nasce com a moeda da língua e acerta no navegador.
const subscribe = () => () => {};

export function useVisitorCurrency(fallback: Currency): Currency {
  return useSyncExternalStore(
    subscribe,
    () => {
      const saved = new RegExp(`(?:^|; )${CURRENCY_COOKIE}=([a-z]+)`).exec(document.cookie)?.[1];
      return isCurrency(saved) ? saved : fallback;
    },
    () => fallback,
  );
}
