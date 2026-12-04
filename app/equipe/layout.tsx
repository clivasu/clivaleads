import type { Metadata } from "next";
import { Inter_Tight, Instrument_Serif, Geist_Mono } from "next/font/google";

// Área da equipe (link + código): mesma linguagem de vidro do site.
const tight = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--font-tight" });
const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-accent" });
const spec = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-spec" });

export const metadata: Metadata = {
  title: "Área da equipe · Cliva",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${tight.variable} ${accent.variable} ${spec.variable} lx-page lx-grain min-h-screen overflow-x-clip font-tight text-ink antialiased selection:bg-mint-200/70`}>
      {children}
    </div>
  );
}
