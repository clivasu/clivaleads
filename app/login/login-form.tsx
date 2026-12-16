"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion, type Variants } from "framer-motion";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { ClivaMark } from "@/components/brand/logo";
import { Snow } from "@/components/brand/snow";
import { HandleInput, type HandleStatus } from "@/components/settings/handle-input";
import { claimHandle } from "@/lib/actions/handle";
import { slugifyHandle } from "@/lib/handles";
import { useI18n } from "@/components/i18n/provider";
import { Lines, Rich } from "@/components/i18n/rich";
import type { AppDict } from "@/lib/i18n/app";
import { fmt } from "@/lib/i18n/config";
import { SEGMENT_TEXT, type Segment } from "@/lib/segment";
import { Turnstile, captchaOn, type TurnstileHandle } from "@/components/auth/turnstile";
import { SiteTracking } from "@/components/site/site-tracking";
import { track } from "@/lib/site-tracking";
import "./auth.css";

type Mode = "signin" | "signup";

// "Continuar com Google": só aparece depois de ligar o Google no Supabase
// (Authentication > Providers) e pôr NEXT_PUBLIC_GOOGLE_LOGIN=1 na Vercel.
const googleOn = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "1";

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

// Mensagens do Supabase Auth na língua da pessoa.
function translateAuthError(msg: string, e: AppDict["auth"]["errors"]): string {
  if (/invalid login credentials/i.test(msg)) return e.invalid;
  if (/already registered|already exists/i.test(msg)) return e.exists;
  if (/email not confirmed/i.test(msg)) return e.unconfirmed;
  if (/password should be at least/i.test(msg)) return e.short;
  if (/rate limit|too many/i.test(msg)) return e.rate;
  if (/invalid email|unable to validate email/i.test(msg)) return e.email;
  if (/captcha/i.test(msg)) return e.captcha;
  return msg;
}

/* ---------- animações (mesmo ritmo do modelo login page v2) ---------- */
const stagger = (dir: 1 | -1): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
  exit: { transition: { staggerChildren: 0.05, staggerDirection: dir } },
});
const loginItem: Variants = {
  hidden: { x: -40, opacity: 0, scale: 0.98 },
  visible: { x: 0, opacity: 1, scale: 1, transition: { duration: 0.45 } },
  exit: { x: -40, opacity: 0, scale: 0.98, transition: { duration: 0.45 } },
};
const signupItem: Variants = {
  hidden: { x: 40, opacity: 0, filter: "blur(8px)" },
  visible: { x: 0, opacity: 1, filter: "blur(0px)", transition: { duration: 0.5 } },
  exit: { x: 40, opacity: 0, filter: "blur(8px)", transition: { duration: 0.45 } },
};
const welcomeLogin: Variants = {
  hidden: { opacity: 0, x: -30, y: -30 },
  visible: { opacity: 1, x: 0, y: 0, transition: { duration: 0.6, delay: 0.2 } },
  exit: { opacity: 0, x: 30, y: 30, transition: { duration: 0.4 } },
};
const welcomeSignup: Variants = {
  hidden: { opacity: 0, x: 30, y: 30 },
  visible: { opacity: 1, x: 0, y: 0, transition: { duration: 0.6, delay: 0.2 } },
  exit: { opacity: 0, x: -30, y: -30, transition: { duration: 0.4 } },
};
const panel: Variants = {
  signin: { x: "25%", skewX: 20 },
  signup: { x: "-85%", skewX: 20 },
};

/* ---------- ícones dos campos ---------- */
const IconUser = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clipRule="evenodd" /></svg>
);
const IconMail = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M1.5 8.67v8.58a3 3 0 003 3h15a3 3 0 003-3V8.67l-8.928 5.493a3 3 0 01-3.144 0L1.5 8.67z" /><path d="M22.5 6.908V6.75a3 3 0 00-3-3h-15a3 3 0 00-3 3v.158l9.714 5.978a1.5 1.5 0 001.572 0L22.5 6.908z" /></svg>
);
const IconLock = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path fillRule="evenodd" d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3a3 3 0 00-3 3v6.75a3 3 0 003 3h10.5a3 3 0 003-3v-6.75a3 3 0 00-3-3v-3c0-2.9-2.35-5.25-5.25-5.25zm3.75 8.25v-3a3.75 3.75 0 10-7.5 0v3h7.5z" clipRule="evenodd" /></svg>
);

function Field({
  id, label, type = "text", value, onChange, icon, variants, autoComplete, minLength,
}: {
  id: string; label: string; type?: string; value: string; onChange: (v: string) => void;
  icon: React.ReactNode; variants: Variants; autoComplete?: string; minLength?: number;
}) {
  return (
    <motion.div className="cl-auth-field" variants={variants}>
      <input id={id} type={type} required placeholder=" " value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} minLength={minLength} />
      <label htmlFor={id}>{label}</label>
      {icon}
    </motion.div>
  );
}

export function LoginForm() {
  const { t: { auth: a }, locale } = useI18n();
  const seg = SEGMENT_TEXT[locale];
  const router = useRouter();
  const [mode, setMode] = useState<Mode | null>(null); // null até ler a URL
  const [animating, setAnimating] = useState(false);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleStatus, setHandleStatus] = useState<HandleStatus>("idle");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);       // "Esqueci minha senha"
  const [resetSent, setResetSent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [segment, setSegment] = useState<Segment>("saude");
  const [captcha, setCaptcha] = useState("");
  const captchaRef = useRef<TurnstileHandle>(null);

  // Vindo da landing: abre em "Criar conta" e preenche o e-mail digitado no hero.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setMode(params.get("cadastro") ? "signup" : "signin");
    if (params.has("esqueci")) setForgot(true);
    if (params.get("segmento") === "beleza") setSegment("beleza");
    if (params.get("link") === "expirado") setNotice("expired");
    if (params.get("erro") === "google") setError(a.errors.google);
    try {
      const saved = sessionStorage.getItem("cliva_signup_email");
      if (saved) { setEmail(saved); sessionStorage.removeItem("cliva_signup_email"); }
    } catch { /* noop */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // rastreamento do site: abriu o cadastro
  useEffect(() => { if (mode === "signup") track({ name: "begin_signup" }); }, [mode]);

  const toggle = (next: Mode) => {
    if (animating || next === mode) return;
    setAnimating(true);
    setError(null);
    setMode(next);
    setTimeout(() => setAnimating(false), 1200);
  };

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) { setError(a.errors.noSupabase); return; }
    if (captchaOn && !captcha) { setError(a.errors.captcha); return; }
    setLoading(true);
    const { error: err } = await createClient().auth.resetPasswordForEmail(email.trim(), captchaOn ? { captchaToken: captcha } : undefined);
    setLoading(false);
    captchaRef.current?.reset();
    // Mesmo sem conta com esse e-mail, a resposta é igual (não revela quem tem conta).
    if (err && /rate limit|too many|captcha/i.test(err.message)) { setError(translateAuthError(err.message, a.errors)); return; }
    setResetSent(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError(a.errors.noSupabaseDemo);
      return;
    }
    if (captchaOn && !captcha) { setError(a.errors.captcha); return; }
    setLoading(true);
    const supabase = createClient();
    const captchaToken = captchaOn ? captcha : undefined;
    const { error: authError } =
      mode === "signin"
        ? await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } })
        : await supabase.auth.signUp({ email, password, options: { data: { full_name: name.trim(), segment }, captchaToken } });
    captchaRef.current?.reset();
    if (authError) {
      setLoading(false);
      setError(translateAuthError(authError.message, a.errors));
      return;
    }
    // Identificador escolhido no cadastro; se não der, fica o gerado pelo e-mail.
    if (mode === "signup" && slugifyHandle(handle)) {
      await claimHandle(handle).catch(() => null);
    }
    setLoading(false);
    // Conta nova vai direto escolher o plano (o painel também redireciona).
    if (mode === "signup") {
      track({ name: "sign_up", method: "email" });
      const plano = new URLSearchParams(window.location.search).get("plano");
      router.push(plano ? `/assinar?plano=${encodeURIComponent(plano)}` : "/assinar");
    } else {
      router.push("/dashboard");
    }
    router.refresh();
  }

  async function google() {
    setError(null);
    if (!isSupabaseConfigured) { setError(a.errors.noSupabaseDemo); return; }
    setLoading(true);
    const params = new URLSearchParams(window.location.search);
    const back = new URL("/auth/callback", window.location.origin);
    const plano = params.get("plano");
    if (plano) back.searchParams.set("plano", plano);
    if (mode === "signup" && segment === "beleza") back.searchParams.set("segmento", "beleza");
    const { error: err } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: back.toString() } });
    // sem erro, o navegador já está indo para o Google
    if (err) { setLoading(false); setError(a.errors.google); }
  }

  const googleBlock = (variants: Variants) => googleOn ? (
    <motion.div variants={variants}>
      <button type="button" className="cl-auth-google" onClick={google} disabled={loading || animating}>
        <GoogleIcon /> {a.google}
      </button>
      <p className="cl-auth-or">{a.or}</p>
    </motion.div>
  ) : null;
  const captchaBlock = (variants: Variants) => captchaOn ? (
    <motion.div variants={variants}><Turnstile ref={captchaRef} onToken={setCaptcha} lang={locale} className="cl-auth-captcha" /></motion.div>
  ) : null;

  const isLogin = mode !== "signup";
  const blockSignup = handleStatus === "taken" || handleStatus === "checking";

  return (
    <div className="cl-auth-page">
      <Snow />
      <div className="relative w-full max-w-[820px]">
        <div
          className={`cl-auth-card mx-auto${googleOn ? " is-tall" : ""}`}
          style={{ opacity: mode ? 1 : 0, transition: "opacity .3s" }}
          // O painel diagonal é maior que o cartão; se o navegador rolar o
          // cartão por dentro ao focar um campo, volta para o topo.
          onScroll={(e) => { if (e.currentTarget.scrollTop) e.currentTarget.scrollTop = 0; }}
        >
          {/* Painel diagonal que varre o cartão ao trocar de modo */}
          <motion.div
            className="cl-auth-shape"
            variants={panel}
            initial={false}
            animate={isLogin ? "signin" : "signup"}
            transition={{ duration: 0.9, ease: "easeInOut" }}
          />

          <LayoutGroup>
            <div className="cl-auth-content">
              {/* Cabeçalho só no celular (o painel diagonal some) */}
              <div className="cl-auth-mobilehead">
                <span className="cl-auth-badge"><ClivaMark size={26} /></span>
                <div>
                  <b>{isLogin ? a.mobile.loginTitle : a.mobile.signupTitle}</b>
                  <span>{isLogin ? a.mobile.loginSub : a.mobile.signupSub}</span>
                </div>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {isLogin ? (
                  <motion.div key="login" className="cl-auth-form is-login" variants={stagger(1)} initial="hidden" animate="visible" exit="exit">
                    {forgot ? (
                      <form onSubmit={sendReset}>
                        <motion.h2 variants={loginItem}>{a.forgotTitle}</motion.h2>
                        {resetSent ? (
                          <motion.p variants={loginItem} className="mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-center text-sm text-emerald-800">
                            <Rich text={fmt(a.resetSent, { email })} className="font-bold" />
                          </motion.p>
                        ) : (
                          <>
                            <motion.p variants={loginItem} className="-mt-3 mb-7 text-center text-sm text-slate-500">{a.forgotIntro}</motion.p>
                            <Field id="reset-email" label={a.email} type="email" value={email} onChange={setEmail} icon={<IconMail />} variants={loginItem} autoComplete="email" />
                            {captchaBlock(loginItem)}
                            {error && <motion.p className="cl-auth-error" variants={loginItem}>{error}</motion.p>}
                            <motion.div variants={loginItem}>
                              <button type="submit" className="cl-auth-btn" disabled={loading}>
                                {loading && <Loader2 className="h-4 w-4 animate-spin" />} {a.sendLink}
                              </button>
                            </motion.div>
                          </>
                        )}
                        <motion.p className="cl-auth-bottom" variants={loginItem}>
                          <button type="button" className="cl-auth-link" onClick={() => { setForgot(false); setResetSent(false); setError(null); }}>{a.backToLogin}</button>
                        </motion.p>
                      </form>
                    ) : (
                    <form onSubmit={submit}>
                      <motion.h2 variants={loginItem}>{a.signIn}</motion.h2>
                      {notice && <motion.p variants={loginItem} className="mb-5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{a.linkExpired}</motion.p>}
                      {googleBlock(loginItem)}
                      <Field id="login-email" label={a.email} type="email" value={email} onChange={setEmail} icon={<IconMail />} variants={loginItem} autoComplete="email" />
                      <Field id="login-password" label={a.password} type="password" value={password} onChange={setPassword} icon={<IconLock />} variants={loginItem} autoComplete="current-password" />
                      <motion.p variants={loginItem} className="-mt-3 mb-4 text-right">
                        <button type="button" className="text-xs font-medium text-slate-500 hover:text-emerald-700" onClick={() => { setForgot(true); setError(null); }}>{a.forgot}</button>
                      </motion.p>
                      {captchaBlock(loginItem)}
                      {error && <motion.p className="cl-auth-error" variants={loginItem}>{error}</motion.p>}
                      <motion.div variants={loginItem}>
                        <button type="submit" className="cl-auth-btn" disabled={loading || animating}>
                          {loading && <Loader2 className="h-4 w-4 animate-spin" />} {a.signIn}
                        </button>
                      </motion.div>
                      <motion.p className="cl-auth-bottom" variants={loginItem}>
                        {a.noAccount}
                        <button type="button" className="cl-auth-link" onClick={() => toggle("signup")} disabled={animating}>{a.createAccount}</button>
                      </motion.p>
                      {!isSupabaseConfigured && (
                        <motion.p className="mt-3 text-center text-xs" variants={loginItem}>
                          <Link href="/dashboard" className="text-slate-400 hover:text-slate-600">{a.demo}</Link>
                        </motion.p>
                      )}
                    </form>
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="signup" className="cl-auth-form is-signup" variants={stagger(-1)} initial="hidden" animate="visible" exit="exit">
                    <form onSubmit={submit}>
                      <motion.h2 variants={signupItem}>{a.createAccount}</motion.h2>
                      {googleBlock(signupItem)}
                      <Field id="signup-name" label={a.yourName} value={name} onChange={setName} icon={<IconUser />} variants={signupItem} autoComplete="name" />
                      <motion.div className="mb-5" variants={signupItem}>
                        <span className="cl-auth-label-static">{seg.question}</span>
                        <div className="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label={seg.question}>
                          {(["saude", "beleza"] as const).map((k) => (
                            <button key={k} type="button" role="radio" aria-checked={segment === k} onClick={() => setSegment(k)}
                              className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${segment === k ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-200"}`}>
                              {seg[k].label}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                      <motion.div className="mb-6" variants={signupItem}>
                        <label htmlFor="signup-handle" className="cl-auth-label-static">{a.yourLink}</label>
                        <HandleInput id="signup-handle" variant="line" value={handle} onChange={setHandle} onStatus={setHandleStatus} optional />
                        {!handle && <p className="mt-1 text-[11px] text-slate-400">{a.linkHint}</p>}
                      </motion.div>
                      <Field id="signup-email" label={a.email} type="email" value={email} onChange={setEmail} icon={<IconMail />} variants={signupItem} autoComplete="email" />
                      <Field id="signup-password" label={a.passwordMin} type="password" value={password} onChange={setPassword} icon={<IconLock />} variants={signupItem} autoComplete="new-password" minLength={6} />
                      {captchaBlock(signupItem)}
                      {error && <motion.p className="cl-auth-error" variants={signupItem}>{error}</motion.p>}
                      <motion.div variants={signupItem}>
                        <button type="submit" className="cl-auth-btn" disabled={loading || animating || blockSignup}>
                          {loading && <Loader2 className="h-4 w-4 animate-spin" />} {a.createAccount}
                        </button>
                      </motion.div>
                      <motion.p className="cl-auth-bottom" variants={signupItem}>
                        {a.haveAccount}
                        <button type="button" className="cl-auth-link" onClick={() => toggle("signin")} disabled={animating}>{a.signIn}</button>
                      </motion.p>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Boas-vindas sobre o painel */}
              <AnimatePresence mode="wait" initial={false}>
                {isLogin ? (
                  <motion.div key="w-login" className="cl-auth-welcome is-login" variants={welcomeLogin} initial="hidden" animate="visible" exit="exit">
                    <span className="cl-auth-badge"><ClivaMark size={28} /></span>
                    <h1><Lines text={a.welcomeLogin} /></h1>
                    <p><Lines text={a.welcomeLoginSub} /></p>
                  </motion.div>
                ) : (
                  <motion.div key="w-signup" className="cl-auth-welcome is-signup" variants={welcomeSignup} initial="hidden" animate="visible" exit="exit">
                    <span className="cl-auth-badge"><ClivaMark size={28} /></span>
                    <h1><Lines text={a.welcomeSignup} /></h1>
                    <p><Lines text={a.welcomeSignupSub} /></p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </LayoutGroup>
        </div>

        <Link href="/" className="mt-5 block text-center text-xs text-slate-400 hover:text-slate-600">{a.backToSite}</Link>
        <SiteTracking lang={locale} />
      </div>
    </div>
  );
}
