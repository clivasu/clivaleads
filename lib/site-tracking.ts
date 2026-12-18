// Rastreamento do site e do cadastro da PRÓPRIA Cliva (GA4, Pixel da Meta e
// conversões do Google Ads). Não tem relação com os pixels das clínicas nos
// funis (components/flow-runner/marketing-pixels.tsx).
//
// - Só liga com os códigos nas variáveis NEXT_PUBLIC_* abaixo. Sem nenhum, nada
//   aparece (nem o aviso de cookies).
// - LGPD: nada de terceiros carrega antes de "Aceitar". Eventos que acontecem
//   antes da resposta ficam esperando; "Recusar" descarta.
// - Nunca envia nome, e-mail, telefone nem dados de pacientes. Só o nome do
//   evento, o plano e o valor.
// - Pixel da Meta e DN.IA valem só nas páginas em português (site, /beleza,
//   login e planos em PT). Inglês e espanhol ficam sem eles.

// Pixel da Meta dos anúncios da Cliva no Brasil (o número é público).
const META_PIXEL_PT = "1515365123861466";
// DN.IA (jornada de compra): conta a visita com as UTMs. Chave pública do
// produto Cliva no DN.IA; não é senha nem dá acesso a nada.
const DNIA = {
  key: "8ed35dd2-6d75-4755-9dda-9f527184efba",
  url: "https://zvbbzpgfqtosocgesncx.supabase.co/functions/v1/track-visit",
};

export const SITE_IDS = {
  ga4: process.env.NEXT_PUBLIC_GA4_ID ?? "",                       // G-XXXXXXX
  meta: process.env.NEXT_PUBLIC_META_PIXEL_ID || META_PIXEL_PT,    // só números
  ads: process.env.NEXT_PUBLIC_GOOGLE_ADS_ID ?? "",                // AW-XXXXXXX
  adsSignup: process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL ?? "",   // rótulo da conversão "criou conta"
  adsPurchase: process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL ?? "", // rótulo da conversão "assinou"
};
export const trackingOn = Boolean(SITE_IDS.ga4 || SITE_IDS.meta || SITE_IDS.ads);

// Idioma da tela aberta (o componente SiteTracking avisa). Meta e DN.IA só em PT.
export type SiteLang = "pt" | "en" | "es";
let lang: SiteLang = "pt";
export function setSiteLang(l: SiteLang) { lang = l; }
const pt = () => lang === "pt";
// Tem algo para medir nesta língua? (sem nada, nem o aviso de cookies aparece)
export const trackingOnFor = (l: SiteLang) => Boolean(SITE_IDS.ga4 || SITE_IDS.ads || (l === "pt" && SITE_IDS.meta));

export type Consent = "granted" | "denied";
export type SiteEvent =
  | { name: "view_plans" }
  | { name: "begin_signup" }
  | { name: "sign_up"; method: "email" | "google" }
  | { name: "subscribe"; id: string; plan: string; value: number; currency: string; trial: boolean };

const KEY = "cliva_site_consent_v1";
export const CONSENT_EVENT = "cliva-site-consent";
export const OPEN_CONSENT_EVENT = "cliva-open-consent";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; push?: unknown; loaded?: boolean; version?: string };
type W = Window & { fbq?: Fbq; _fbq?: unknown; dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
const win = () => window as W;

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch { return null; }
}

export function saveConsent(c: Consent) {
  try { localStorage.setItem(KEY, c); } catch { /* sem armazenamento: vale só nesta página */ }
  memo = c;
  if (c === "granted") { load(); flush(); } else queue.length = 0;
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: c }));
}

let memo: Consent | null = null;
const consent = () => memo ?? (memo = readConsent());

let googleLoaded = false;
const queue: SiteEvent[] = [];

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  s.referrerPolicy = "strict-origin-when-cross-origin";
  document.head.appendChild(s);
}

function loadGoogle() {
  if (googleLoaded) return;
  googleLoaded = true;
  const w = win();
  const gid = SITE_IDS.ga4 || SITE_IDS.ads;
  if (!gid) return;
  w.dataLayer = w.dataLayer || [];
  w.gtag = w.gtag || function gtag(...args: unknown[]) { w.dataLayer!.push(args); };
  w.gtag("js", new Date());
  if (SITE_IDS.ga4) w.gtag("config", SITE_IDS.ga4, { send_page_view: false });
  if (SITE_IDS.ads) w.gtag("config", SITE_IDS.ads);
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gid)}`);
}

// Pixel da Meta: carrega só numa tela em português.
function loadMeta(): boolean {
  if (!SITE_IDS.meta || !pt()) return false;
  const w = win();
  if (w.fbq) return true;
  const n = function (...args: unknown[]) {
    const f = n as Fbq;
    if (f.callMethod) f.callMethod(...args); else f.queue!.push(args);
  } as Fbq;
  Object.assign(n, { push: n, loaded: true, version: "2.0", queue: [] });
  w.fbq = n;
  w._fbq = n;
  addScript("https://connect.facebook.net/en_US/fbevents.js");
  // não lê campos nem botões da página
  w.fbq("set", "autoConfig", false, SITE_IDS.meta);
  w.fbq("init", SITE_IDS.meta);
  return true;
}

function load() {
  if (!trackingOn) return;
  loadGoogle();
  loadMeta();
}

// DN.IA: visita com UTMs (mesmo formato do código do DN.IA, sem decorar links
// de checkout, porque a assinatura da Cliva não passa por Eduzz/Kiwify).
const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
function dniaView() {
  if (!pt()) return;
  try {
    const now = Date.now();
    const get = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
    const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento */ } };
    const cookie = (n: string) => { const m = document.cookie.match(new RegExp(`(^|;)\\s*${n}=([^;]+)`)); return m ? decodeURIComponent(m[2]) : null; };
    let vid: unknown = get("dnv_id") || cookie("dnv_id");
    if (typeof vid !== "string" || !/^dnv_[a-z0-9]{8,40}$/i.test(vid)) vid = `dnv_${Math.random().toString(36).slice(2, 10)}${now.toString(36)}`;
    put("dnv_id", vid);
    try { document.cookie = `dnv_id=${vid};path=/;max-age=${180 * 86400};SameSite=Lax`; } catch { /* sem cookie */ }
    const q = new URLSearchParams(location.search);
    const utm: Record<string, string> = {};
    for (const k of UTM) { const v = q.get(k); if (v) utm[k] = v.slice(0, 200); }
    const has = Object.keys(utm).length > 0;
    if (has) { put("dnv_last", { u: utm, t: now }); if (!get("dnv_first")) put("dnv_first", { u: utm, t: now }); }
    const body = JSON.stringify({
      k: DNIA.key, v: vid, e: "view",
      p: location.href.split("#")[0].slice(0, 500), r: (document.referrer || "").slice(0, 500),
      utm, fbclid: q.get("fbclid"),
    });
    if (navigator.sendBeacon) navigator.sendBeacon(DNIA.url, new Blob([body], { type: "text/plain" }));
    else void fetch(DNIA.url, { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" } }).catch(() => {});
  } catch { /* rastreamento nunca quebra a página */ }
}

// Visita da página (chamado a cada tela do site, também nas trocas sem recarregar).
export function pageview() {
  if (!trackingOn || consent() !== "granted") return;
  load();
  const w = win();
  if (SITE_IDS.ga4) w.gtag?.("event", "page_view", { page_location: location.origin + location.pathname, page_title: document.title });
  if (loadMeta()) w.fbq?.("track", "PageView");
  dniaView();
}

function send(e: SiteEvent) {
  const w = win();
  const g = (...a: unknown[]) => w.gtag?.(...a);
  const f = (...a: unknown[]) => { if (loadMeta()) w.fbq?.(...a); };
  const ads = (label: string, extra: Record<string, unknown> = {}) => {
    if (SITE_IDS.ads && label) g("event", "conversion", { send_to: `${SITE_IDS.ads}/${label}`, ...extra });
  };
  switch (e.name) {
    case "view_plans":
      g("event", "view_item_list", { item_list_name: "planos" });
      f("track", "ViewContent", { content_name: "planos" });
      break;
    case "begin_signup":
      g("event", "begin_signup");
      f("trackCustom", "IniciouCadastro");
      break;
    case "sign_up":
      g("event", "sign_up", { method: e.method });
      f("track", "CompleteRegistration", { status: true });
      ads(SITE_IDS.adsSignup);
      break;
    case "subscribe":
      g("event", "purchase", {
        transaction_id: e.id, value: e.value, currency: e.currency,
        items: [{ item_id: e.plan, item_name: e.plan, price: e.value, quantity: 1 }],
      });
      f("track", e.trial ? "StartTrial" : "Subscribe", { value: e.value, currency: e.currency, predicted_ltv: e.value * 12 }, { eventID: e.id });
      ads(SITE_IDS.adsPurchase, { value: e.value, currency: e.currency, transaction_id: e.id });
      break;
  }
}

function flush() {
  while (queue.length) send(queue.shift()!);
}

// Uma vez por sessão do navegador para cada chave (recarregar a página não conta de novo).
function once(key: string): boolean {
  try {
    const k = `cliva_site_ev:${key}`;
    if (sessionStorage.getItem(k)) return false;
    sessionStorage.setItem(k, "1");
  } catch { /* sem armazenamento: conta assim mesmo */ }
  return true;
}

export function track(e: SiteEvent) {
  if (!trackingOnFor(lang)) return;
  const c = consent();
  if (c === "denied") return;
  const key = e.name === "subscribe" ? `subscribe:${e.id}` : e.name === "sign_up" ? "sign_up" : e.name;
  if (!once(key)) return;
  if (c === "granted") { load(); send(e); } else queue.push(e);
}
