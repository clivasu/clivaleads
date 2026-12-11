// Grava os vídeos dos quizzes (Chrome headless + ffmpeg).
// 1. Crie app/zz-cenas/page.tsx (temporária) que renderize <Palco s lang t /> e
//    exponha window.seek(t) com flushSync; suba `npm run dev`.
// 2. node scripts/quiz-videos/gravar.mjs [1-pt 2-es ...]   (sem nada: todos)
//    node scripts/quiz-videos/gravar.mjs --folha 1-pt       (só uma folha de conferência)
// 3. Apague a página temporária.
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const OUT = new URL("../../public/materiais/quiz-cliva/", import.meta.url).pathname.replace(/%20/g, " ");
const NAMES = { 1: "pre-atendimento", 2: "agenda", 3: "retorno" };
const POSTER = { 1: 2.6, 2: 2.8, 3: 1.6 };
const PORT = 9344, FPS = 30;
const args = process.argv.slice(2);
const sheet = args[0] === "--folha";
const jobs = (sheet ? args.slice(1) : args).length ? (sheet ? args.slice(1) : args) : ["1-pt", "2-pt", "3-pt", "1-es", "2-es", "3-es"];

const work = mkdtempSync(join(tmpdir(), "cenas-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(work, "perfil")}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pend = new Map();
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async (e) => { const r = await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "js"); return r.result.value; };

try {
  let url;
  for (let i = 0; i < 60 && !url; i++) { try { url = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((p) => p.type === "page")?.webSocketDebuggerUrl; } catch { /* abrindo */ } await sleep(200); }
  ws = new WebSocket(url);
  await new Promise((r) => ws.addEventListener("open", r));
  ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); const p = pend.get(m.id); if (p) { pend.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result); } });
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 450, deviceScaleFactor: 2, mobile: false });
  mkdirSync(OUT, { recursive: true });
  for (const job of jobs) {
    const [s, lang] = job.split("-");
    await send("Page.navigate", { url: `http://localhost:3000/zz-cenas?s=${s}&lang=${lang}` });
    for (let i = 0; i < 120; i++) { await sleep(250); if (await js("typeof window.seek === 'function'").catch(() => false)) break; }
    await js("document.fonts.ready.then(() => { const st = document.createElement('style'); st.textContent = 'nextjs-portal{display:none!important}'; document.head.appendChild(st); return 1; })");
    await sleep(600);
    const dur = await js("window.dur");
    const dir = join(work, job); mkdirSync(dir);
    const grab = async (t, file, format = "jpeg") => { await js(`window.seek(${t})`); const r = await send("Page.captureScreenshot", { format, ...(format === "jpeg" ? { quality: 95 } : {}) }); writeFileSync(file, Buffer.from(r.data, "base64")); };
    if (sheet) {
      const n = 12;
      for (let i = 0; i < n; i++) await grab(((i + 0.5) / n) * dur, join(dir, `f${String(i).padStart(4, "0")}.jpg`));
      const o = join(process.env.FOLHA ?? tmpdir(), `folha-${job}.jpg`);
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(dir, "f%04d.jpg"), "-vf", "scale=360:-1,tile=6x2:padding=6", "-frames:v", "1", o]);
      console.log(o); continue;
    }
    const total = Math.round(dur * FPS);
    for (let i = 0; i < total; i++) await grab(i / FPS, join(dir, `f${String(i).padStart(4, "0")}.jpg`));
    const mp4 = join(OUT, `${NAMES[s]}-${lang}.mp4`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", join(dir, "f%04d.jpg"), "-c:v", "libx264", "-preset", "veryslow", "-crf", "25", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart", "-an", mp4]);
    await grab(POSTER[s], join(dir, "poster.png"), "png");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(dir, "poster.png"), "-c:v", "libwebp", "-quality", "82", "-frames:v", "1", mp4.replace(".mp4", ".webp")]);
    console.log(mp4);
  }
} finally { try { ws?.close(); } catch { /* ok */ } chrome.kill(); await sleep(300); rmSync(work, { recursive: true, force: true }); }
