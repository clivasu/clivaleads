// O PostgREST devolve no máximo 1000 linhas por pedido (limite do Supabase).
// Lê a primeira página com a contagem e as outras em paralelo.
export const PAGE = 1000;

type Res = { data: unknown[] | null; error: { code?: string; message: string } | null; count?: number | null };
type Q = { range: (a: number, b: number) => PromiseLike<Res> };

export async function fetchAll<T>(make: (withCount: boolean) => Q, max = 20000): Promise<{ rows: T[]; error: { code?: string; message: string } | null }> {
  const first = await make(true).range(0, PAGE - 1);
  if (first.error) return { rows: [], error: first.error };
  const rows = [...((first.data ?? []) as T[])];
  const total = Math.min(max, first.count ?? rows.length);
  if (rows.length < PAGE || total <= PAGE) return { rows, error: null };
  const starts: number[] = [];
  for (let i = PAGE; i < total; i += PAGE) starts.push(i);
  const pages = await Promise.all(starts.map((s) => make(false).range(s, Math.min(s + PAGE, total) - 1)));
  for (const p of pages) {
    if (p.error) return { rows, error: p.error };
    rows.push(...((p.data ?? []) as T[]));
  }
  return { rows, error: null };
}
