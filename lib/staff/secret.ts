import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

// Link e código da área da equipe (0023). O link leva um token aleatório de
// 32 caracteres; o código tem 6 números e fica guardado só como hash scrypt.
// A sessão é um cookie assinado (HMAC) que vale um turno de trabalho.

export const STAFF_COOKIE = "cliva_equipe";
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const LOCK_MS = 15 * 60 * 1000;
const N = 16384;

export const newToken = () => randomBytes(24).toString("base64url");
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const isToken = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{24,64}$/.test(t);
export const isCode = (c: unknown): c is string => typeof c === "string" && /^\d{6}$/.test(c);

function derive(code: string, salt: Buffer, n: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(code, salt, 32, { N: n, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))));
}

export async function hashCode(code: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(code, salt, N);
  return `scrypt$${N}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyCode(code: string, stored: string): Promise<boolean> {
  const [alg, nStr, saltStr, keyStr] = stored.split("$");
  const n = Number(nStr);
  if (alg !== "scrypt" || !saltStr || !keyStr || !Number.isInteger(n) || n < 1024 || n > 1 << 20 || (n & (n - 1)) !== 0) return false;
  const expected = Buffer.from(keyStr, "base64url");
  const got = await derive(code, Buffer.from(saltStr, "base64url"), n);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

// Chave da sessão: STAFF_SESSION_SECRET, ou derivada da service role (não sai do servidor).
// Sem Supabase (modo demonstração), uma chave fixa só para a área de exemplo.
function key(): Buffer | null {
  const explicit = process.env.STAFF_SESSION_SECRET;
  if (explicit) return Buffer.from(explicit);
  const sr = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (sr) return createHash("sha256").update(`cliva-staff-session:${sr}`).digest();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return createHash("sha256").update("cliva-staff-session:demo").digest();
  return null;
}

const sign = (payload: string, k: Buffer) => createHmac("sha256", k).update(payload).digest("base64url");

export function issueSession(accessId: string, version: number, now = Date.now()): string | null {
  const k = key();
  if (!k) return null;
  const payload = `${accessId}.${version}.${now + SESSION_TTL_MS}`;
  return `${payload}.${sign(payload, k)}`;
}

export function readSession(value: string | undefined, now = Date.now()): { accessId: string; version: number } | null {
  const k = key();
  if (!k || !value) return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [accessId, v, exp, sig] = parts;
  const expected = Buffer.from(sign(`${accessId}.${v}.${exp}`, k));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (!(Number(exp) > now)) return null;
  const version = Number(v);
  return Number.isInteger(version) && version >= 1 ? { accessId, version } : null;
}

export const cookiePath = (token: string) => `/equipe/${token}`;
