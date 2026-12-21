const TZ = '-03:00';
export const ymd = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10);
export function somaDias(dia: string, n: number) { const d = new Date(`${dia}T12:00:00${TZ}`); d.setUTCDate(d.getUTCDate() + n); return ymd(d); }
export function intervaloVisao(visao: 'dia' | 'semana' | 'mes', dia: string): { ini: string; fim: string } {
  if (visao === 'dia') return { ini: dia, fim: somaDias(dia, 1) };
  if (visao === 'semana') { const dow = new Date(`${dia}T12:00:00${TZ}`).getUTCDay(); const ini = somaDias(dia, -dow); return { ini, fim: somaDias(ini, 7) }; }
  const [a, m] = dia.split('-').map(Number); const ini = `${a}-${String(m).padStart(2, '0')}-01`;
  const prox = m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`; return { ini, fim: prox };
}
export function paraIso(dia: string, hora: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return null;
  const d = new Date(`${dia}T${hora}:00${TZ}`); return isNaN(d.getTime()) ? null : d.toISOString();
}
export function mensagemConflito(msg: string): string | null {
  return /agendamentos_(tecnico_id_)?periodo|exclusion|23P01|conflicting key/i.test(msg) ? 'Esse técnico já tem um atendimento nesse horário. Escolha outro horário.' : null;
}
export const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
export const diaDe = (iso: string) => ymd(new Date(iso));
