// Lógica pura do seletor de datas (valores ISO AAAA-MM-DD).
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export function dataValida(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false; const [y, mo, d] = [+m[1], +m[2], +m[3]];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}
export function mesDe(s: string, hoje: string): { ano: number; mes: number } { const b = dataValida(s) ? s : hoje; return { ano: +b.slice(0, 4), mes: +b.slice(5, 7) }; }
export function mudarMes(ano: number, mes: number, delta: number) { const t = ano * 12 + (mes - 1) + delta; return { ano: Math.floor(t / 12), mes: (t % 12) + 1 }; }
// Células do mês: null = vazio antes do dia 1; o resto é o ISO do dia.
export function celulasDoMes(ano: number, mes: number): (string | null)[] {
  const inicio = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay(); const dias = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return [...Array(inicio).fill(null), ...Array.from({ length: dias }, (_, i) => iso(ano, mes, i + 1))];
}
