// Identificador público da conta: cliva.me/<handle>/<funil>.
// Regras compartilhadas entre cadastro, Configurações e servidor.

// Rotas e nomes do próprio app que não podem virar identificador.
export const RESERVED_HANDLES = new Set([
  "f", "api", "login", "cadastro", "dashboard", "flows", "leads", "analytics",
  "schedule", "settings", "admin", "new", "builder", "assinar", "bio",
  "templates", "brand", "_next", "favicon.ico", "icon.png", "apple-icon.png",
  "www", "app", "suporte", "ajuda", "help", "blog", "planos", "auth", "redefinir-senha", "equipe",
  "pt", "en", "es", "beleza", "beauty", "belleza",
]);

// Links oficiais da marca: só a conta oficial da Cliva pode usar.
export const OFFICIAL_EMAIL = "clivasuporte@gmail.com";
export const OFFICIAL_HANDLES = new Set(["cliva", "clivame"]);

// Erro para link oficial usado por outra conta (null = pode usar).
export function officialHandleError(handle: string, email?: string | null): string | null {
  if (!OFFICIAL_HANDLES.has(handle)) return null;
  return (email ?? "").toLowerCase() === OFFICIAL_EMAIL ? null : `"${handle}" é reservado. Escolha outro.`;
}

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;

export function slugifyHandle(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, HANDLE_MAX);
}

// Versão para digitação: permite o hífen no fim enquanto a pessoa escreve.
export function typingHandle(v: string): string {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, HANDLE_MAX);
}

// Motivo do erro de formato, para cada tela mostrar o texto na sua língua.
export type HandleErrorCode = "short" | "reserved" | "taken";
export function handleFormatCode(handle: string): HandleErrorCode | null {
  if (handle.length < HANDLE_MIN) return "short";
  if (RESERVED_HANDLES.has(handle)) return "reserved";
  return null;
}

// Erro de formato (null = formato válido; a disponibilidade é checada no servidor).
export function handleFormatError(handle: string): string | null {
  if (handle.length < HANDLE_MIN) return `Use pelo menos ${HANDLE_MIN} letras ou números.`;
  if (RESERVED_HANDLES.has(handle)) return `"${handle}" é reservado. Escolha outro.`;
  return null;
}
