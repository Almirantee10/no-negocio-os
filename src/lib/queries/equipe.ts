import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import { usePreferencia } from './os';

export type Membro = { atende: boolean; login: string | null; email_contato: string | null; ultimo_acesso: string | null; user_id: string; nome: string; papel: 'proprietario' | 'gestor' | 'tecnico'; ativo: boolean; eu: boolean; email: string | null; telefone: string | null; whatsapp: string | null; cargo: string | null; especialidade: string | null; admissao: string | null; cpf: string | null; permissoes_extra: Record<string, boolean> | null };
export type Vagas = { plano: string; limite: number; usados: number; restantes: number };
export type Produtividade = { user_id: string; nome: string; papel: string; ativo: boolean; atribuidas: number; finalizadas: number; pendentes: number; horas: number; km: number; tempo_medio_min: number | null; faturamento: number | null; descontos: number | null };
export type MeuTrabalho = { hoje: number; proximos: number; abertas: number; em_atendimento: number; pendentes: number; atrasadas: number; finalizadas: number; horas: number; km: number; orcamentos_meus: number };

// Permissões que o proprietário pode liberar/restringir por técnico (todas aplicadas pelo servidor via RLS/RPC).
export const PERMISSOES_TECNICO: [string, string][] = [
  ['os.criar', 'Criar O.S.'], ['os.ver_todas', 'Ver ordens de outros técnicos'], ['cliente.gerenciar', 'Cadastrar e editar clientes'],
  ['financeiro.ver', 'Ver valores e financeiro'], ['financeiro.editar', 'Registrar recebimentos'], ['orcamento.aprovar', 'Aprovar orçamentos'],
  ['catalogo.gerenciar', 'Gerenciar produtos e serviços'], ['relatorios.ver', 'Ver relatórios da equipe'],
  ['orcamento.criar', 'Criar orçamentos'], ['cliente.ver_todos', 'Ver todos os clientes'], ['preco.alterar', 'Alterar preços'], ['desconto.conceder', 'Conceder descontos'], ['os.cancelar', 'Cancelar atendimentos'], ['horas.editar', 'Editar horas trabalhadas'],
];

export function useEquipe() {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['equipe', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.rpc('equipe_membros', { p_empresa: empresa!.id }); if (error) throw error; return (data ?? []) as Membro[]; } });
}
export function useVagas() {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['equipe-vagas', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.rpc('equipe_vagas', { p_empresa: empresa!.id }); if (error) throw error; return ((data ?? [])[0] ?? null) as Vagas | null; } });
}
export function useProdutividade(ini: string, fim: string, ligado: boolean, cliente: string | null = null, tipo: string | null = null) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['equipe-prod', empresa?.id, ini, fim, cliente, tipo], enabled: !!empresa && ligado, queryFn: async () => {
    const { data, error } = await supabase.rpc('equipe_produtividade', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_cliente: cliente, p_tipo: tipo }); if (error) throw error;
    return (data ?? []).map((r: any) => ({ ...r, horas: Number(r.horas), km: Number(r.km), tempo_medio_min: r.tempo_medio_min == null ? null : Number(r.tempo_medio_min), faturamento: r.faturamento == null ? null : Number(r.faturamento), descontos: r.descontos == null ? null : Number(r.descontos) })) as Produtividade[]; } });
}
export type Atividade = { em: string; user_id: string; nome: string; descricao: string };
export function useAtividades(user: string | null, ligado: boolean) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['equipe-ativ', empresa?.id, user], enabled: !!empresa && ligado, queryFn: async () => {
    const { data, error } = await supabase.rpc('equipe_atividades', { p_empresa: empresa!.id, p_user: user, p_limite: 30 }); if (error) throw error; return (data ?? []) as Atividade[]; } });
}
export function useMeuTrabalho(ini: string, fim: string) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['meu-trabalho', empresa?.id, ini, fim], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.rpc('meu_trabalho', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim }); if (error) throw error; return data as MeuTrabalho; } });
}
async function chamar(corpo: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('equipe-usuario', { body: corpo });
  if (error) { let msg = 'Não foi possível concluir a ação.'; try { const j = await (error as any).context?.json?.(); if (j?.erro) msg = j.erro; } catch { /* mantém padrão */ } throw new Error(msg); }
  if (data?.erro) throw new Error(data.erro); return data;
}
const limpar = (m: string, padrao: string) => (/Limite do plano|já possui|Informe|Somente|proprietário|Perfil/.test(m) ? m : padrao);
export function useEquipeMut() {
  const qc = useQueryClient(); const { empresa } = useSessao();
  const inval = () => { for (const k of ['equipe', 'equipe-vagas', 'equipe-prod']) void qc.invalidateQueries({ queryKey: [k] }); };
  return {
    salvar: useMutation({ mutationFn: async (v: { user: string; dados: Record<string, unknown> }) => {
      const { error } = await supabase.rpc('equipe_salvar', { p_empresa: empresa!.id, p_user: v.user, p: v.dados }); if (error) throw new Error(limpar(error.message, 'Não foi possível salvar.')); }, onSuccess: inval }),
    criarUsuario: useMutation({ mutationFn: async (v: Record<string, unknown>) => chamar({ ...v, acao: 'criar', empresa_id: empresa!.id }), onSuccess: inval }),
    acaoUsuario: useMutation({ mutationFn: async (v: { acao: 'senha' | 'ativo'; user_id: string; senha?: string; ativo?: boolean }) => chamar({ ...v, empresa_id: empresa!.id }), onSuccess: inval }),
  };
}

// Visualização do aplicativo: administradores alternam entre "Meu trabalho" e "Gestão do negócio" sem trocar de conta.
export type ModoApp = 'meu' | 'gestao';
export function useModoApp() {
  const { pode } = useSessao(); const podeAlternar = pode('os.ver_todas');
  const [pref, setPref] = usePreferencia<ModoApp>('modo_app', 'gestao');
  const modo: ModoApp = podeAlternar ? pref : 'meu';
  return { modo, setModo: setPref, podeAlternar };
}

export type Notificacao = { id: string; titulo: string; corpo: string | null; os_id: string | null; lida: boolean; criado_em: string };
export function useNotificacoes() {
  const { session } = useSessao(); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['notificacoes', session?.user.id], enabled: !!session, refetchInterval: 30_000, queryFn: async () => {
    const { data, error } = await supabase.from('notificacoes').select('id,titulo,corpo,os_id,lida,criado_em').order('criado_em', { ascending: false }).limit(20); if (error) throw error; return (data ?? []) as Notificacao[]; } });
  const lerTodas = useMutation({ mutationFn: async () => { const { error } = await supabase.from('notificacoes').update({ lida: true }).eq('lida', false); if (error) throw error; }, onSuccess: () => qc.invalidateQueries({ queryKey: ['notificacoes'] }) });
  return { ...q, lerTodas };
}

// Nomes dos membros (qualquer usuário da empresa): mostra o técnico responsável em Kanban, listas e O.S.
export function useNomesEquipe() {
  const { empresa } = useSessao();
  const q = useQuery({ queryKey: ['equipe-nomes', empresa?.id], enabled: !!empresa, staleTime: 5 * 60_000, queryFn: async () => {
    const { data, error } = await supabase.rpc('equipe_nomes', { p_empresa: empresa!.id }); if (error) throw error; return (data ?? []) as { user_id: string; nome: string; papel: string }[]; } });
  const mapa = new Map((q.data ?? []).map((m) => [m.user_id, m.nome]));
  return (id?: string | null) => (id ? mapa.get(id) ?? null : null);
}
