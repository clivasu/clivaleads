"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { updateOrg } from "@/lib/actions/org";
import { HandleInput, type HandleStatus } from "@/components/settings/handle-input";
import { UploadButton } from "@/components/bio/upload-button";
import { useI18n } from "@/components/i18n/provider";
import { COUNTRY_CODES, countryLabel, isCountryCode, phoneExample, toCountry, type CountryCode } from "@/lib/phone";
import type { Locale } from "@/lib/i18n/config";

// Textos do país da clínica (o resto do formulário entra no dicionário na tradução das telas).
const COUNTRY_TEXT: Record<Locale, { label: string; hint: string }> = {
  pt: { label: "País da clínica", hint: "Números digitados sem o código do país (o seu e os dos pacientes) usam o código deste país no WhatsApp. Número de outro país: comece com + e o código." },
  en: { label: "Clinic country", hint: "Numbers typed without a country code (yours and your patients') get this country's code on WhatsApp. For a number from another country, start with + and the code." },
  es: { label: "País de la clínica", hint: "Los números escritos sin código de país (el tuyo y los de tus pacientes) usan el código de este país en WhatsApp. Para un número de otro país, empieza con + y el código." },
};

interface OrgLike {
  name: string;
  logo_url?: string | null;
  slug: string;
  primary_color: string | null;
  whatsapp_number: string | null;
  instagram: string | null;
  default_message: string | null;
  country?: string | null;
}

export function OrgSettingsForm({ org, baseUrl }: { org: OrgLike; baseUrl: string }) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(org.name);
  const [handle, setHandle] = useState(org.slug);
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [color, setColor] = useState(org.primary_color ?? "#7C3AED");
  const [whatsapp, setWhatsapp] = useState(org.whatsapp_number ?? "");
  const [country, setCountry] = useState<CountryCode>(toCountry(org.country));
  const { locale } = useI18n();
  const ct = COUNTRY_TEXT[locale];
  const [instagram, setInstagram] = useState(org.instagram ?? "");
  const [message, setMessage] = useState(org.default_message ?? "");
  const [logo, setLogo] = useState<string | null>(org.logo_url ?? null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    startTransition(async () => {
      const res = await updateOrg({ name, handle, primaryColor: color, whatsapp, instagram, defaultMessage: message, logoUrl: logo, country });
      setMsg(res.ok ? { ok: true, text: "Salvo com sucesso." } : { ok: false, text: res.error ?? "Falha ao salvar." });
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Clínica</CardTitle></CardHeader>
      <CardContent>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <div className="grid gap-2">
            <Label>Logo da clínica</Label>
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-slate-50 text-xs text-slate-400">
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="Logo" className="h-full w-full object-cover" />
                ) : "Logo"}
              </span>
              <UploadButton label={logo ? "Trocar logo" : "Enviar logo"} maxSizeMB={2} onUploaded={setLogo} />
              {logo && <button type="button" onClick={() => setLogo(null)} className="text-sm text-slate-500 hover:text-rose-600">Remover</button>}
            </div>
            <p className="text-xs text-slate-400">Aparece no topo do painel. Salve para aplicar.</p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="handle">Seu identificador (link público)</Label>
            <HandleInput value={handle} onChange={setHandle} onStatus={setHandleStatus} host={baseUrl.replace(/^https?:\/\//, "")} />
            <p className="text-xs text-slate-500">
              Seus funis ficam em <span className="font-medium text-slate-700">{baseUrl}/{handle || "seu-id"}/nome-do-funil</span>
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="color">Cor principal</Label>
            <div className="flex items-center gap-3">
              <span className="h-9 w-9 shrink-0 rounded-md border" style={{ background: color }} />
              <Input id="color" value={color} onChange={(e) => setColor(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="country">{ct.label}</Label>
            <select id="country" value={country} onChange={(e) => { if (isCountryCode(e.target.value)) setCountry(e.target.value); }}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {COUNTRY_CODES.map((c) => <option key={c} value={c}>{countryLabel(c, locale)}</option>)}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="whatsapp">WhatsApp</Label>
            <Input id="whatsapp" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder={country === "BR" ? "5561999999999" : phoneExample(country)} />
            <p className="text-xs text-slate-500">{ct.hint}</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="instagram">Instagram</Label>
            <Input id="instagram" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@suaclinica" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="msg">Mensagem padrão (fim do funil)</Label>
            <Input id="msg" value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>

          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-600" : "text-destructive"}`}>{msg.text}</p>}
          <Button type="submit" disabled={pending || handleStatus === "taken" || handleStatus === "checking"} className="mt-2">
            {pending ? "Salvando..." : "Salvar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
