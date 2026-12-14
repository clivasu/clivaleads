"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Scissors, Stethoscope } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { setOrgSegment } from "@/lib/actions/org";
import { useI18n } from "@/components/i18n/provider";
import { SEGMENT_TEXT, type Segment } from "@/lib/segment";
import { cn } from "@/lib/utils";

// Configurações → Tipo de negócio (saúde ou beleza).
export function SegmentCard({ initial }: { initial: Segment }) {
  const { locale } = useI18n();
  const t = SEGMENT_TEXT[locale];
  const router = useRouter();
  const [value, setValue] = useState<Segment>(initial);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const pick = (s: Segment) => {
    if (s === value || pending) return;
    const before = value;
    setValue(s);
    setMsg(null);
    start(async () => {
      const r = await setOrgSegment(s);
      if (!r.ok) { setValue(before); setMsg({ ok: false, text: r.error === "db" ? t.needDb : t.error }); return; }
      setMsg({ ok: true, text: t.saved });
      router.refresh();
    });
  };

  const opts: { key: Segment; icon: typeof Stethoscope }[] = [{ key: "saude", icon: Stethoscope }, { key: "beleza", icon: Scissors }];
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">{t.title} {pending && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}</CardTitle>
        <p className="text-sm text-slate-500">{t.desc}</p>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t.title}>
          {opts.map(({ key, icon: Icon }) => {
            const on = value === key;
            return (
              <button key={key} type="button" role="radio" aria-checked={on} onClick={() => pick(key)} disabled={pending}
                className={cn("flex items-start gap-3 rounded-xl border-2 p-4 text-left transition",
                  on ? "border-emerald-500 bg-emerald-50/60" : "border-slate-200 hover:border-emerald-200")}>
                <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", on ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500")}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">{t[key].label}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{t[key].hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        {msg && <p className={cn("mt-3 text-sm", msg.ok ? "text-emerald-700" : "text-rose-600")}>{msg.text}</p>}
      </CardContent>
    </Card>
  );
}
