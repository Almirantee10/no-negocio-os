// Regras do painel administrativo da plataforma (funções puras, testáveis). Os dados vêm das funções admin_* do banco.
import { ROTULO_STATUS } from './assinatura';

export type Linha = {
  produto?: string;
  id: string; codigo: number; proprietario?: string | null; nome: string; nome_fantasia?: string | null; razao_social?: string | null; doc?: string | null; email?: string | null;
  telefone?: string | null; whatsapp?: string | null; cidade?: string | null; uf?: string | null; cep?: string | null; endereco?: Record<string, any> | null; segmento?: string[] | null;
  criado_em: string; origem?: string | null; plano?: string | null; valor_mensal?: number | null; desconto_pct?: number | null; valor_efetivo?: number | null; status: string; acesso: 'total' | 'leitura'; status_gravado?: string;
  trial_inicio?: string | null; trial_fim?: string | null; dias_restantes?: number | null; contratada_em?: string | null; proximo_vencimento?: string | null; acesso_ate?: string | null; periodo_fim?: string | null;
  forma_pagamento?: string | null; ultimo_pagamento?: string | null; total_pago?: number | null; pendente?: number | null; dias_atraso?: number | null; ultimo_acesso?: string | null; primeiro_acesso?: string | null;
  usuarios?: number | null; acoes_30d?: number | null; ativada?: boolean; etapa?: string | null; responsavel_comercial?: string | null; proximo_contato?: string | null; ultimo_contato?: string | null;
  interesse?: string | null; dificuldades?: string | null; motivo_nao_contratacao?: string | null; motivo_cancelamento?: string | null; cupom?: string | null;
};

const DIA = 86400000;
const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
// Diferença em dias de calendário (0 = hoje, 1 = amanhã, -2 = há dois dias).
export const diasCalendario = (iso: string | null | undefined, agora = new Date()): number | null => (iso ? Math.round((inicioDoDia(new Date(iso)) - inicioDoDia(agora)) / DIA) : null);
export const diasDesde = (iso: string | null | undefined, agora = new Date()): number | null => (iso ? Math.floor((agora.getTime() - new Date(iso).getTime()) / DIA) : null);

// Data que importa para cada situação (fim do teste, vencimento, fim da cortesia).
export function dataChave(l: Linha): string | null {
  if (['em_teste', 'teste_expirado', 'aguardando_pagamento'].includes(l.status)) return l.trial_fim ?? null;
  if (['ativa', 'vencida'].includes(l.status)) return l.proximo_vencimento ?? null;
  if (['cortesia', 'liberada_manual'].includes(l.status)) return l.acesso_ate ?? null;
  if (l.status === 'cancelada') return l.periodo_fim ?? null;
  return null;
}
export type Tom = 'ok' | 'aviso' | 'erro' | 'neutro';
export function relativo(l: Linha, agora = new Date()): { texto: string; tom: Tom } {
  const d = diasCalendario(dataChave(l), agora); if (d == null) return { texto: '—', tom: 'neutro' };
  if (d === 0) return { texto: 'Hoje', tom: 'aviso' }; if (d < 0) return { texto: `${-d} dia${d === -1 ? '' : 's'} atrás`, tom: 'erro' };
  return { texto: `${d} dia${d === 1 ? '' : 's'}`, tom: d <= 3 ? 'aviso' : 'neutro' };
}
export const TOM_STATUS: Record<string, Tom> = { em_teste: 'neutro', teste_expirado: 'erro', aguardando_pagamento: 'aviso', ativa: 'ok', vencida: 'erro', cancelada: 'erro', suspensa: 'erro', liberada_manual: 'aviso', cortesia: 'aviso', sem_assinatura: 'neutro' };
export const rotuloStatus = (s: string) => ROTULO_STATUS[s as keyof typeof ROTULO_STATUS] ?? s;
// Status financeiro (cobrança) separado do status de acesso.
export function statusCobranca(l: Linha): string {
  if (l.status === 'ativa') return 'Em dia'; if (l.status === 'vencida') return 'Vencida'; if (l.status === 'aguardando_pagamento') return 'Aguardando pagamento';
  if (l.status === 'cancelada') return 'Cancelada'; if (['cortesia', 'liberada_manual'].includes(l.status)) return 'Sem cobrança (liberado)'; if (l.status === 'em_teste') return 'Em teste'; return l.contratada_em ? 'Sem pagamento ativo' : 'Nunca contratou';
}
export const statusAcesso = (l: Linha) => (l.acesso === 'total' ? 'Liberado' : 'Somente leitura');

export type Filtro = { busca?: string; preset?: string; status?: string; segmento?: string; uf?: string; acesso?: string; produto?: string };
const norm = (s: unknown) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const digitos = (s: unknown) => String(s ?? '').replace(/\D/g, '');

export const PRESETS: Record<string, { rotulo: string; teste: (l: Linha, agora: Date) => boolean }> = {
  novos: { rotulo: 'Novos cadastros', teste: (l, a) => l.status === 'em_teste' && (diasDesde(l.criado_em, a) ?? 99) <= 2 },
  em_teste: { rotulo: 'Em teste', teste: (l) => l.status === 'em_teste' },
  teste_3d: { rotulo: 'Vencendo em até 3 dias', teste: (l, a) => l.status === 'em_teste' && (diasCalendario(l.trial_fim, a) ?? 99) <= 3 },
  teste_hoje: { rotulo: 'Vencendo hoje', teste: (l, a) => l.status === 'em_teste' && diasCalendario(l.trial_fim, a) === 0 },
  teste_amanha: { rotulo: 'Vencendo amanhã', teste: (l, a) => l.status === 'em_teste' && diasCalendario(l.trial_fim, a) === 1 },
  expirados: { rotulo: 'Teste expirado', teste: (l) => l.status === 'teste_expirado' },
  convertidos: { rotulo: 'Convertidos em assinantes', teste: (l) => !!l.contratada_em },
  ativos: { rotulo: 'Assinaturas ativas', teste: (l) => l.status === 'ativa' },
  vence_hoje: { rotulo: 'Vencendo hoje', teste: (l, a) => l.status === 'ativa' && diasCalendario(l.proximo_vencimento, a) === 0 },
  vence_7: { rotulo: 'Vencendo em 7 dias', teste: (l, a) => l.status === 'ativa' && (diasCalendario(l.proximo_vencimento, a) ?? -1) >= 0 && (diasCalendario(l.proximo_vencimento, a) ?? 99) <= 7 },
  vence_15: { rotulo: 'Vencendo em 15 dias', teste: (l, a) => l.status === 'ativa' && (diasCalendario(l.proximo_vencimento, a) ?? -1) >= 0 && (diasCalendario(l.proximo_vencimento, a) ?? 99) <= 15 },
  vencidas: { rotulo: 'Vencidas / inadimplentes', teste: (l) => l.status === 'vencida' },
  aguardando: { rotulo: 'Aguardando pagamento', teste: (l) => l.status === 'aguardando_pagamento' },
  canceladas: { rotulo: 'Canceladas', teste: (l) => l.status === 'cancelada' },
  cortesias: { rotulo: 'Cortesias', teste: (l) => l.status === 'cortesia' },
  liberacoes: { rotulo: 'Liberações manuais', teste: (l) => l.status === 'liberada_manual' },
  cortesia_fim: { rotulo: 'Cortesias perto do fim', teste: (l, a) => ['cortesia', 'liberada_manual'].includes(l.status) && l.acesso_ate != null && (diasCalendario(l.acesso_ate, a) ?? 99) <= 7 && (diasCalendario(l.acesso_ate, a) ?? -1) >= 0 },
  sem_acesso: { rotulo: 'Sem acessar há 7+ dias', teste: (l, a) => (diasDesde(l.criado_em, a) ?? 0) > 7 && (l.ultimo_acesso == null || (diasDesde(l.ultimo_acesso, a) ?? 0) >= 7) },
  sem_uso: { rotulo: 'Cadastrou e não usou', teste: (l, a) => !l.ativada && (diasDesde(l.criado_em, a) ?? 0) >= 2 },
  aguardando_contato: { rotulo: 'Aguardando contato', teste: (l) => ['em_teste', 'teste_expirado'].includes(l.status) && !l.ultimo_contato },
  cancel_recente: { rotulo: 'Cancelamentos recentes', teste: (l, a) => l.status_gravado === 'cancelada' && (diasDesde(l.periodo_fim, a) ?? 99) <= 7 },
};
export function filtrarLinhas(rows: Linha[], f: Filtro, agora = new Date()): Linha[] {
  const b = norm(f.busca).trim(); const bd = digitos(f.busca); const p = f.preset ? PRESETS[f.preset] : null;
  return rows.filter((l) => {
    if (p && !p.teste(l, agora)) return false;
    if (f.status && l.status !== f.status) return false; if (f.segmento && !(l.segmento ?? []).includes(f.segmento)) return false;
    if (f.produto && (l.produto ?? 'os') !== f.produto) return false;
    if (f.uf && l.uf !== f.uf) return false; if (f.acesso && l.acesso !== f.acesso) return false;
    if (!b) return true;
    return norm([l.nome, l.nome_fantasia, l.razao_social, l.proprietario, l.email, l.cidade].join(' ')).includes(b) || (bd.length >= 3 && [l.doc, l.telefone, l.whatsapp].some((x) => digitos(x).includes(bd))) || String(l.codigo) === b;
  });
}
export function ordenar<T>(rows: T[], valor: (r: T) => string | number | null | undefined, desc = false): T[] {
  const m = desc ? -1 : 1;
  return [...rows].sort((a, b) => { const x = valor(a), y = valor(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR')) * m; });
}
export const paginar = <T,>(rows: T[], pagina: number, tamanho: number) => rows.slice((pagina - 1) * tamanho, pagina * tamanho);
export const totalPaginas = (n: number, tamanho: number) => Math.max(1, Math.ceil(n / tamanho));

export function kpisComerciais(rows: Linha[], agora = new Date()) {
  const n = (k: string) => rows.filter((l) => PRESETS[k].teste(l, agora)).length; const mesmoMes = (iso: string) => { const d = new Date(iso); return d.getMonth() === agora.getMonth() && d.getFullYear() === agora.getFullYear(); };
  const base = rows.filter((l) => l.status !== 'em_teste'); const conv = rows.filter((l) => l.contratada_em).length; const canc = rows.filter((l) => l.status === 'cancelada').length;
  const vivas = rows.filter((l) => ['ativa', 'vencida', 'cancelada'].includes(l.status)).length;
  return {
    total: rows.length, hoje: rows.filter((l) => diasCalendario(l.criado_em, agora) === 0).length, semana: rows.filter((l) => (diasDesde(l.criado_em, agora) ?? 99) < 7).length, mes: rows.filter((l) => mesmoMes(l.criado_em)).length,
    teste_iniciados_hoje: rows.filter((l) => l.trial_inicio && diasCalendario(l.trial_inicio, agora) === 0).length, teste_iniciados_periodo: rows.filter((l) => l.trial_inicio && (diasDesde(l.trial_inicio, agora) ?? 99) < 30).length,
    assin_pro: rows.filter((l) => l.status === 'ativa' && /^pro$/i.test(l.plano ?? '')).length, assin_master: rows.filter((l) => l.status === 'ativa' && /^master$/i.test(l.plano ?? '')).length, assin_vip: rows.filter((l) => l.status === 'ativa' && /vip/i.test(l.plano ?? '')).length,
    em_teste: n('em_teste'), teste_hoje: n('teste_hoje'), teste_3d: n('teste_3d'), expirados: n('expirados'), ativos: n('ativos'), vencendo: n('vence_7'), inadimplentes: n('vencidas'), cancelados: n('canceladas'), cortesias: n('cortesias'),
    conversao_pct: base.length ? Math.round((1000 * conv) / base.length) / 10 : 0, cancelamento_pct: vivas ? Math.round((1000 * canc) / vivas) / 10 : 0,
  };
}
export const ALERTAS: { id: string; rotulo: string }[] = [
  { id: 'teste_hoje', rotulo: 'Testes vencendo hoje' }, { id: 'teste_amanha', rotulo: 'Testes vencendo amanhã' }, { id: 'vence_7', rotulo: 'Assinaturas vencendo em 7 dias' }, { id: 'vencidas', rotulo: 'Pagamentos atrasados' },
  { id: 'sem_acesso', rotulo: 'Clientes sem acessar há 7+ dias' }, { id: 'sem_uso', rotulo: 'Cadastraram e não utilizaram' }, { id: 'aguardando_contato', rotulo: 'Clientes aguardando contato' },
  { id: 'cortesia_fim', rotulo: 'Cortesias próximas do encerramento' }, { id: 'cancel_recente', rotulo: 'Cancelamentos recentes' },
];
export const alertasDe = (rows: Linha[], agora = new Date()) => ALERTAS.map((a) => ({ ...a, n: rows.filter((l) => PRESETS[a.id].teste(l, agora)).length }));

export function contar<T>(rows: T[], chave: (r: T) => string | string[] | null | undefined): [string, number][] {
  const m = new Map<string, number>(); for (const r of rows) { const k = chave(r); for (const x of (Array.isArray(k) ? k : [k])) { if (!x) continue; m.set(x, (m.get(x) ?? 0) + 1); } }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// Kanban comercial: a etapa sugerida nunca altera cobrança nem acesso; só organiza o acompanhamento.
export const ETAPAS: { id: string; rotulo: string }[] = [
  { id: 'novo_cadastro', rotulo: 'Novo cadastro' }, { id: 'em_teste', rotulo: 'Em teste gratuito' }, { id: 'primeiro_contato', rotulo: 'Primeiro contato realizado' }, { id: 'acompanhamento', rotulo: 'Em acompanhamento' },
  { id: 'proximo_vencimento', rotulo: 'Próximo do vencimento' }, { id: 'aguardando_contratacao', rotulo: 'Aguardando contratação' }, { id: 'assinante', rotulo: 'Assinante ativo' },
  { id: 'teste_expirado', rotulo: 'Teste expirado' }, { id: 'recuperacao', rotulo: 'Recuperação de cliente' }, { id: 'cancelado', rotulo: 'Cancelado' },
];
export function etapaAuto(l: Linha, agora = new Date()): string {
  if (l.status === 'cancelada') return 'cancelado'; if (l.status === 'teste_expirado') return 'teste_expirado'; if (l.status === 'aguardando_pagamento') return 'aguardando_contratacao';
  if (['ativa', 'vencida'].includes(l.status)) return PRESETS.vence_7.teste(l, agora) ? 'proximo_vencimento' : 'assinante';
  if (l.status === 'em_teste') return (diasDesde(l.criado_em, agora) ?? 9) <= 1 && !l.ultimo_contato ? 'novo_cadastro' : l.ultimo_contato ? 'primeiro_contato' : 'em_teste';
  return 'assinante';
}
export const etapaDe = (l: Linha, agora = new Date()) => (l.etapa && ETAPAS.some((e) => e.id === l.etapa) ? l.etapa : etapaAuto(l, agora));

export const PERIODOS_RAPIDOS: { rotulo: string; dias: number | null }[] = [...[7, 15, 30, 60, 90, 180, 365].map((d): { rotulo: string; dias: number | null } => ({ rotulo: `${d} dias`, dias: d })), { rotulo: 'Prazo indeterminado', dias: null }];
export const validadeEm = (dias: number | null, agora = new Date()): string | null => { if (dias == null) return null; const d = new Date(agora.getTime() + dias * DIA); d.setHours(23, 59, 59, 0); return d.toISOString(); };
export const dataParaFim = (s: string): string | null => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T23:59:59-03:00`).toISOString() : null);

export type ColunaDef = { id: string; titulo: string; padrao?: boolean; valor: (l: Linha) => string | number | null | undefined; alinhar?: 'right' };
const d = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
const m = (n?: number | null) => (n == null ? '' : n.toFixed(2).replace('.', ','));
export const COLUNAS: ColunaDef[] = [
  { id: 'codigo', titulo: 'ID', valor: (l) => l.codigo }, { id: 'nome', titulo: 'Empresa', padrao: true, valor: (l) => l.nome }, { id: 'proprietario', titulo: 'Proprietário', padrao: true, valor: (l) => l.proprietario },
  { id: 'fantasia', titulo: 'Nome fantasia', valor: (l) => l.nome_fantasia }, { id: 'razao', titulo: 'Razão social', valor: (l) => l.razao_social }, { id: 'doc', titulo: 'CPF/CNPJ', valor: (l) => l.doc },
  { id: 'email', titulo: 'E-mail', valor: (l) => l.email }, { id: 'telefone', titulo: 'Telefone', valor: (l) => l.telefone }, { id: 'whatsapp', titulo: 'WhatsApp', padrao: true, valor: (l) => l.whatsapp ?? l.telefone },
  { id: 'cidade', titulo: 'Cidade', valor: (l) => l.cidade }, { id: 'uf', titulo: 'UF', valor: (l) => l.uf }, { id: 'segmento', titulo: 'Segmento', padrao: true, valor: (l) => (l.segmento ?? []).join(', ') },
  { id: 'criado', titulo: 'Cadastro', padrao: true, valor: (l) => l.criado_em }, { id: 'origem', titulo: 'Origem', valor: (l) => l.origem }, { id: 'plano', titulo: 'Plano', valor: (l) => l.plano },
  { id: 'mensalidade', titulo: 'Mensalidade', alinhar: 'right', valor: (l) => l.valor_efetivo ?? l.valor_mensal }, { id: 'status', titulo: 'Status', padrao: true, valor: (l) => rotuloStatus(l.status) },
  { id: 'trial_inicio', titulo: 'Início do teste', valor: (l) => l.trial_inicio }, { id: 'trial_fim', titulo: 'Fim do teste', valor: (l) => l.trial_fim }, { id: 'dias', titulo: 'Dias restantes', alinhar: 'right', valor: (l) => l.dias_restantes },
  { id: 'ult_pag', titulo: 'Último pagamento', valor: (l) => l.ultimo_pagamento }, { id: 'venc', titulo: 'Vencimento', padrao: true, valor: (l) => dataChave(l) }, { id: 'atraso', titulo: 'Dias de atraso', alinhar: 'right', valor: (l) => l.dias_atraso },
  { id: 'ult_acesso', titulo: 'Último acesso', padrao: true, valor: (l) => l.ultimo_acesso }, { id: 'usuarios', titulo: 'Usuários', alinhar: 'right', valor: (l) => l.usuarios }, { id: 'resp', titulo: 'Responsável comercial', valor: (l) => l.responsavel_comercial },
];
const DATAS = new Set(['criado', 'trial_inicio', 'trial_fim', 'ult_pag', 'venc', 'ult_acesso']);
const MOEDAS = new Set(['mensalidade']);
export function textoCelula(c: ColunaDef, l: Linha): string { const v = c.valor(l); if (v == null || v === '') return ''; if (DATAS.has(c.id)) return d(String(v)); if (MOEDAS.has(c.id)) return m(Number(v)); return String(v); }
// CSV com separador ";" e BOM: abre direto no Excel em português.
export function paraCsv(rows: Linha[], cols: ColunaDef[]): string {
  const esc = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return '\uFEFF' + [cols.map((c) => esc(c.titulo)).join(';'), ...rows.map((l) => cols.map((c) => esc(textoCelula(c, l))).join(';'))].join('\r\n');
}
export const linkWhatsapp = (num?: string | null, texto?: string) => { const n = digitos(num).replace(/^55/, ''); return n.length >= 10 ? `https://wa.me/55${n}${texto ? `?text=${encodeURIComponent(texto)}` : ''}` : null; };

// Evolução de empresas cadastradas calculada no cliente (para perfis sem acesso ao financeiro): acumulado mês a mês.
export function serieCadastros(rows: { criado_em: string }[], agora: Date, meses = 6): { mes: string; acumulado: number }[] {
  const out: { mes: string; acumulado: number }[] = [];
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i + 1, 1)); // 1º dia do mês seguinte
    const fim = d.getTime(); const ini = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - i, 1));
    out.push({ mes: `${ini.getUTCFullYear()}-${String(ini.getUTCMonth() + 1).padStart(2, '0')}`, acumulado: rows.filter((r) => new Date(r.criado_em).getTime() < fim).length });
  }
  return out;
}
