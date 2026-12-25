// Regras da Central Administrativa: implantação, saúde do cliente e rótulos (puras e testáveis).
import type { Linha } from './admin';
import { diasDesde } from './admin';

export const ETAPAS = ['Pagamento confirmado', 'E-mail de ativação enviado', 'Conta ativada', 'Senha cadastrada', 'Primeiro acesso realizado', 'Cadastro da empresa concluído', 'Primeiro cliente cadastrado', 'Primeiro equipamento cadastrado', 'Primeira O.S. criada', 'Primeira O.S. finalizada'];
export const pctImplantacao = (e: boolean[]) => Math.round((e.filter(Boolean).length / ETAPAS.length) * 100);
export const etapaAtual = (e: boolean[]) => { const i = e.findIndex((x) => !x); return i < 0 ? 'Implantação concluída' : `Falta: ${ETAPAS[i]}`; };

export type Criterios = { inativoDias: number; riscoDias: number; baixaAcoes: number; implantacaoDias: number };
export const CRITERIOS_PADRAO: Criterios = { inativoDias: 30, riscoDias: 14, baixaAcoes: 10, implantacaoDias: 30 };
export type Saude = 'Ativo' | 'Baixa utilização' | 'Inativo' | 'Em implantação' | 'Em risco';
// Classificação automática com os motivos. Empresa inativa NÃO é tratada como cancelada.
export function classificarSaude(l: Linha, etapas: boolean[] | undefined, c: Criterios = CRITERIOS_PADRAO, agora = new Date()): { saude: Saude; motivos: string[] } {
  const motivos: string[] = []; const sem = diasDesde(l.ultimo_acesso, agora); const idade = diasDesde(l.criado_em, agora) ?? 0; const teveOs = !!etapas?.[8];
  if (!teveOs && idade <= c.implantacaoDias) { motivos.push(`Cadastrada há ${idade} dia(s), ainda sem a primeira O.S.`); return { saude: 'Em implantação', motivos }; }
  if (sem == null) { motivos.push('Nunca acessou o sistema'); return { saude: 'Inativo', motivos }; }
  if (sem > c.inativoDias) { motivos.push(`Sem acessar há ${sem} dias`); return { saude: 'Inativo', motivos }; }
  const risco: string[] = [];
  if (sem > c.riscoDias) risco.push(`Sem acessar há ${sem} dias`);
  if (['vencida', 'suspensa'].includes(l.status) && (l.acoes_30d ?? 0) < c.baixaAcoes) risco.push('Assinatura vencida com baixa utilização');
  if (risco.length) return { saude: 'Em risco', motivos: risco };
  if ((l.acoes_30d ?? 0) < c.baixaAcoes) { motivos.push(`Apenas ${l.acoes_30d ?? 0} ação(ões) nos últimos 30 dias (mínimo ${c.baixaAcoes})`); return { saude: 'Baixa utilização', motivos }; }
  motivos.push(`${l.acoes_30d} ações nos últimos 30 dias`); return { saude: 'Ativo', motivos };
}

export const FUNCIONALIDADE: Record<string, string> = { os: 'Ordens de serviço', orcamentos: 'Orçamentos', agenda: 'Agenda', clientes: 'Cadastro de clientes', equipamentos: 'Cadastro de equipamentos', horas: 'Apontamento de horas', km: 'Apontamento de KM (deslocamento)', fotos: 'Fotos e mídias das O.S.', financeiro: 'Financeiro (contas a receber)', preventiva: 'Manutenção preventiva', catalogo: 'Catálogo de serviços' };
const TAB: Record<string, string> = { ordens_servico: 'Ordem de serviço', os_retirada: 'Retirada do equipamento', orcamentos: 'Orçamento', contas_receber: 'Conta a receber', os_qualidade: 'Controle de qualidade da O.S.', os_diagnostico: 'Diagnóstico da O.S.', pagamentos: 'Pagamento', clientes: 'Cliente' };
const ACAO: Record<string, string> = { INSERT: 'criado(a)', UPDATE: 'atualizado(a)', DELETE: 'excluído(a)' };
export const eventoRotulo = (tabela: string, acao: string) => `${TAB[tabela] ?? tabela.replace(/_/g, ' ')} ${ACAO[acao] ?? acao.toLowerCase()}`;
export const bytes = (n: number) => (n >= 1073741824 ? `${(n / 1073741824).toFixed(2)} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`).replace('.', ',');
