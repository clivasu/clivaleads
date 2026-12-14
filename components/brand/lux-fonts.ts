import { Inter_Tight, Geist_Mono } from "next/font/google";

// Fontes do visual "pérola e menta" (site e área da equipe) para telas do app
// que usam os mesmos cards, como a escolha de plano.
const tight = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-tight" });
const spec = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-spec" });

export const luxFontVars = `${tight.variable} ${spec.variable}`;
