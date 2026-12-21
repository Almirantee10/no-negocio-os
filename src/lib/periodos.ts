const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const PERIODOS: { id: string; rotulo: string }[] = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['semana', 'Esta semana'], ['mes', 'Este mês'], ['mes_ant', 'Mês anterior'], ['30d', 'Últimos 30 dias'], ['90d', 'Últimos 90 dias'], ['ano', 'Este ano'], ['ano_ant', 'Ano anterior'], ['custom', 'Personalizado']].map(([id, rotulo]) => ({ id, rotulo }));
export function intervalo(id: string, hoje = new Date()): { ini: string; fim: string } {
  const y = hoje.getFullYear(), m = hoje.getMonth(), d = hoje.getDate(); const dia = (n: number) => new Date(y, m, d + n);
  switch (id) {
    case 'hoje': return { ini: iso(hoje), fim: iso(hoje) }; case 'ontem': return { ini: iso(dia(-1)), fim: iso(dia(-1)) };
    case 'semana': return { ini: iso(dia(-hoje.getDay())), fim: iso(hoje) };
    case 'mes_ant': return { ini: iso(new Date(y, m - 1, 1)), fim: iso(new Date(y, m, 0)) };
    case '30d': return { ini: iso(dia(-29)), fim: iso(hoje) }; case '90d': return { ini: iso(dia(-89)), fim: iso(hoje) };
    case 'ano': return { ini: `${y}-01-01`, fim: iso(hoje) }; case 'ano_ant': return { ini: `${y - 1}-01-01`, fim: `${y - 1}-12-31` };
    default: return { ini: iso(new Date(y, m, 1)), fim: iso(hoje) };
  }
}
export const variacao = (atual: number, anterior: number) => (anterior > 0 ? Math.round(((atual - anterior) / anterior) * 1000) / 10 : null);
