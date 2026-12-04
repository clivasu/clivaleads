import { Inter_Tight, Instrument_Serif, Geist_Mono } from "next/font/google";
import { SmoothScroll, Reveal } from "@/components/landing/motion";
import { LandingNav } from "@/components/landing/nav";
import { Hero } from "@/components/landing/hero";
import { SectionHead } from "@/components/landing/glass";
import { ProductWindow, SpecRow, Fronts } from "@/components/landing/product";
import { Ecosystem } from "@/components/landing/ecosystem";
import { FunnelSteps, LivePhone } from "@/components/landing/funnels";
import { Audience, Models } from "@/components/landing/sections";
import { Comparison, Pricing, Faq, FinalCta, Footer, StickyCta } from "@/components/landing/closing";

// Tipografia só da landing: grotesca fina, serifa itálica de acento e mono de ficha técnica.
const tight = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500"], variable: "--font-tight" });
const accent = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-accent" });
const spec = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-spec" });

export const metadata = {
  title: "Cliva | Pré-atendimento, agenda e vendas para clínicas",
  description:
    "Funis que qualificam o paciente antes do WhatsApp, agenda por profissional e um Ecossistema de vendas com equipe, médicos e meta do mês. Teste 7 dias grátis.",
  openGraph: {
    title: "Cliva | Do primeiro clique ao paciente que volta",
    description: "Funis de pré-atendimento, agenda e Ecossistema de vendas para clínicas. Teste 7 dias grátis.",
    images: ["/cliva-hero.webp"],
  },
};

const SECTION = "mx-auto max-w-[1240px] px-6 pt-28 md:pt-40";

export default function Home() {
  return (
    <div className={`${tight.variable} ${accent.variable} ${spec.variable} lx-page lx-grain min-h-screen overflow-x-clip font-tight text-ink antialiased selection:bg-mint-200/70`}>
      <SmoothScroll />
      <LandingNav />

      <main>
        <Hero />

        {/* o produto por dentro */}
        <section id="produto" className="mx-auto max-w-[1240px] px-6 pt-10 md:pt-16">
          <Reveal y={50}><ProductWindow /></Reveal>
          <Reveal delay={0.1}><div className="mt-4"><SpecRow /></div></Reveal>
        </section>

        <section className={SECTION}>
          <SectionHead
            n="01" label="Uma conta, três frentes"
            title="Tudo o que a clínica faz para vender, |conectado|."
            sub="O lead que chega pelo funil vira horário na agenda, a oferta feita na consulta entra no Ecossistema e o retorno volta para a fila. Nada fica em planilha."
          />
          <div className="mt-14"><Fronts /></div>
        </section>

        <section id="ecossistema" className={SECTION}>
          <SectionHead
            n="02" label="Ecossistema de vendas · novo"
            title="Saiba quem vende, quem dá lucro e |quanto falta|."
            sub="Painéis de meta, equipe comercial, médicos e funis de venda. Cada um minimiza quando você não precisa dele, e o aparelho lembra a sua escolha."
          />
          <div className="mt-14"><Ecosystem /></div>
        </section>

        <section id="funis" className={SECTION}>
          <div className="grid items-center gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,.85fr)]">
            <div>
              <SectionHead
                n="03" label="Funis de pré-atendimento"
                title="O paciente responde |antes| do WhatsApp."
                sub="Perguntas que acolhem, qualificam e explicam o caso. A recepção conversa só com quem está pronto para agendar."
              />
              <FunnelSteps />
            </div>
            <Reveal y={40}><LivePhone /></Reveal>
          </div>
        </section>

        <section id="modelos" className={SECTION}>
          <SectionHead
            n="04" label="Modelos prontos · toque para testar"
            title="Comece por um funil que |já funciona|."
            sub="Abra um modelo e responda como se fosse a paciente. É o mesmo funil que você edita e publica."
          />
          <div className="mt-14"><Models /></div>
        </section>

        <section className={SECTION}>
          <SectionHead n="05" label="Para quem é" title="Feito para quem |atende| pacientes." center />
          <div className="mt-12"><Audience /></div>
        </section>

        <section className="mx-auto max-w-5xl px-6 pt-28 md:pt-40">
          <SectionHead n="06" label="Na rotina" title="A diferença aparece |na agenda|." center />
          <div className="mt-12"><Comparison /></div>
        </section>

        <section id="planos" className={SECTION}>
          <SectionHead n="07" label="Planos · 7 dias grátis" title="Escolha o plano da |sua clínica|." sub="Agenda, pacientes e Ecossistema vêm em todos os planos. Muda o número de funis e de leads." center />
          <div className="mt-14"><Pricing /></div>
        </section>

        <section id="faq" className={SECTION}>
          <SectionHead n="08" label="Dúvidas" title="Perguntas |frequentes|." center />
          <div className="mt-12"><Faq /></div>
        </section>

        <section className={SECTION}>
          <FinalCta />
        </section>
      </main>

      <Footer />
      <StickyCta />
    </div>
  );
}
