"use client";

import { createContext, useContext } from "react";
import { DEFAULT_COUNTRY, toCountry, type CountryCode } from "@/lib/phone";

// País da clínica para os componentes do navegador (links do WhatsApp e
// validação de telefone). Fora do provider, Brasil.
const Ctx = createContext<CountryCode>(DEFAULT_COUNTRY);

export function OrgCountryProvider({ country, children }: { country: string | null | undefined; children: React.ReactNode }) {
  return <Ctx.Provider value={toCountry(country)}>{children}</Ctx.Provider>;
}

export const useOrgCountry = () => useContext(Ctx);
