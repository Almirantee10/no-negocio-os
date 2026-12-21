// Logica pura (sem Deno/RN) que transforma a extracao da IA em rascunho de O.S. A IA nunca grava: so propoe.
export type Extracao = { cliente_nome?: string | null; tecnico_nome?: string | null; tipo?: string | null; equipamento?: string | null; data?: string | null; hora?: string | null; descricao: string };
export type Ctx = { agora: Date; clientes: { id: string; nome: string }[]; tecnicos: { id: string; nome: string }[]; tipos: { id: string; nome: string }[] };
export type Rascunho = { cliente_id?: string; cliente_nome?: string; tecnico_id?: string; tipo_id?: string; equipamento?: string; data_hora: string | null; descricao: string };

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function achar<T extends { nome: string }>(q: string | null | undefined, lista: T[]): { unico?: T; varios: T[] } {
  if (!q || !norm(q)) return { varios: [] };
  const n = norm(q); const exato = lista.filter((x) => norm(x.nome) === n); if (exato.length === 1) return { unico: exato[0], varios: [] };
  const toks = n.split(/\s+/); const m = lista.filter((x) => { const nx = norm(x.nome); return toks.every((t) => nx.includes(t)); });
  return m.length === 1 ? { unico: m[0], varios: [] } : { varios: m };
}
const TZ_OFFSET_H = 3; // America/Sao_Paulo (UTC-3, sem horario de verao)
function dataHora(data: string | null | undefined, hora: string | null | undefined, agora: Date): string | null {
  if (!data || !hora || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return null;
  const local = new Date(agora.getTime() - TZ_OFFSET_H * 3600000); let y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate();
  const nd = norm(data);
  if (nd === 'amanha') d += 1; else if (nd === 'hoje') { /* mantem */ } else if (/^\d{4}-\d{2}-\d{2}$/.test(nd)) { [y, m, d] = [Number(nd.slice(0, 4)), Number(nd.slice(5, 7)) - 1, Number(nd.slice(8, 10))]; } else return null;
  const [hh, mm] = hora.split(':').map(Number); const dt = new Date(Date.UTC(y, m, d, hh + TZ_OFFSET_H, mm));
  return isNaN(dt.getTime()) ? null : dt.toISOString();
}
export function resolverRascunho(e: Extracao, ctx: Ctx): { rascunho: Rascunho; perguntas: string[] } {
  const perguntas: string[] = []; const r: Rascunho = { data_hora: null, descricao: e.descricao };
  const c = achar(e.cliente_nome, ctx.clientes);
  if (c.unico) r.cliente_id = c.unico.id;
  else if (c.varios.length > 1) { r.cliente_nome = e.cliente_nome ?? undefined; perguntas.push(`Qual cliente? Encontrei: ${c.varios.map((x) => x.nome).join(' ou ')}.`); }
  else if (e.cliente_nome) { r.cliente_nome = e.cliente_nome; perguntas.push(`Não encontrei o cliente "${e.cliente_nome}". Deseja cadastrá-lo?`); }
  else perguntas.push('Para qual cliente é esta O.S.?');
  const t = achar(e.tecnico_nome, ctx.tecnicos);
  if (t.unico) r.tecnico_id = t.unico.id; else if (e.tecnico_nome) perguntas.push(t.varios.length > 1 ? `Qual técnico? ${t.varios.map((x) => x.nome).join(' ou ')}.` : `Não encontrei o técnico "${e.tecnico_nome}" na equipe.`);
  const k = achar(e.tipo, ctx.tipos); if (k.unico) r.tipo_id = k.unico.id;
  if (e.equipamento) r.equipamento = e.equipamento;
  r.data_hora = dataHora(e.data, e.hora, ctx.agora);
  if (!r.data_hora) perguntas.push('Para quando é o atendimento? Informe a data e o horário.');
  return { rascunho: r, perguntas };
}
