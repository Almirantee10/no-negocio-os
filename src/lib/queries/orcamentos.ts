import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { uuid } from '../uuid';
import { useSessao } from './sessao';
import type { Item } from '../money';
import { itensParaRpc } from '../../components/SeletorItens';

export type Orcamento = { id: string; numero: number; status: string; cliente_id: string; descricao: string | null; validade: string | null; prazo_execucao: string | null; condicoes_pagamento: string | null; garantia: string | null; obs: string | null; desconto: number; versao: number; os_id: string | null; criado_em: string; aprovado_em: string | null; aprovado_versao: number | null };

export function statusEfetivo(o: Pick<Orcamento, 'status' | 'validade'>): string {
  const hoje = new Date().toISOString().slice(0, 10);
  return ['rascunho', 'enviado', 'visualizado'].includes(o.status) && o.validade && o.validade < hoje ? 'vencido' : o.status;
}
export const diasDesde = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

export function useOrcamentos() {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['orcamentos', empresa?.id], enabled: !!empresa,
    queryFn: async () => {
      const { data, error } = await supabase.from('orcamentos').select('*, clientes(nome,whatsapp)').order('numero', { ascending: false }).limit(400);
      if (error) throw error;
      const ids = (data ?? []).map((o: any) => o.id);
      const { data: tot } = ids.length ? await supabase.from('orcamentos_totais').select('orcamento_id,total').in('orcamento_id', ids) : { data: [] as any[] };
      const m = new Map((tot ?? []).map((t: any) => [t.orcamento_id, Number(t.total)]));
      return (data ?? []).map((o: any) => ({ ...(o as Orcamento), cliente_nome: o.clientes?.nome as string, cliente_whatsapp: (o.clientes?.whatsapp ?? null) as string | null, total: m.get(o.id) ?? 0 }));
    },
  });
}

export function useOrcamento(id?: string) {
  return useQuery({
    queryKey: ['orcamento', id], enabled: !!id,
    queryFn: async () => {
      const [o, it, tot] = await Promise.all([
        supabase.from('orcamentos').select('*, clientes(id,nome,whatsapp)').eq('id', id!).single(),
        supabase.from('orcamento_itens').select('*').eq('orcamento_id', id!).order('id'),
        supabase.from('orcamentos_totais').select('*').eq('orcamento_id', id!).single(),
      ]);
      if (o.error) throw o.error;
      return { orc: o.data as any as Orcamento & { clientes: { id: string; nome: string; whatsapp: string | null } }, itens: (it.data ?? []) as any[], total: Number(tot.data?.total ?? 0) };
    },
  });
}

export type SalvarOrc = { id?: string; cliente_id: string; descricao?: string; validade?: string; prazo_execucao?: string; condicoes_pagamento?: string; garantia?: string; obs?: string; desconto: number; itens: Item[] };

export function useSalvarOrcamento() {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: SalvarOrc) => {
      const id = v.id ?? uuid();
      const { itens, ...campos } = v;
      const { error } = await supabase.from('orcamentos').upsert({ ...campos, id, empresa_id: empresa!.id, validade: v.validade || null }, { onConflict: 'id' });
      if (error) throw new Error('Não foi possível salvar o orçamento.');
      const r = await supabase.rpc('salvar_itens_orcamento', { p_orc: id, p_itens: itensParaRpc(itens) });
      if (r.error) throw new Error('O orçamento foi salvo, mas os itens não. Tente salvar de novo.');
      return id;
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['orcamentos'] }); void qc.invalidateQueries({ queryKey: ['orcamento'] }); },
  });
}

export function useAcaoOrcamento() {
  const qc = useQueryClient();
  const inval = () => { void qc.invalidateQueries({ queryKey: ['orcamentos'] }); void qc.invalidateQueries({ queryKey: ['orcamento'] }); void qc.invalidateQueries({ queryKey: ['os'] }); };
  return {
    status: useMutation({ mutationFn: async ({ id, status }: { id: string; status: string }) => { const { error } = await supabase.from('orcamentos').update({ status }).eq('id', id); if (error) throw new Error('Ação não permitida.'); }, onSuccess: inval }),
    token: useMutation({ mutationFn: async (id: string) => { const { data, error } = await supabase.rpc('criar_token_portal', { p_escopo: 'orcamento', p_alvo: id, p_dias: 30 }); if (error) throw new Error('Não foi possível gerar o link.'); return data as string; } }),
    converter: useMutation({ mutationFn: async (id: string) => { const { data, error } = await supabase.rpc('converter_orcamento', { p_orc: id }); if (error) throw new Error(error.message.includes('aprovado') ? 'O orçamento precisa estar aprovado.' : 'Não foi possível converter.'); return data as string; }, onSuccess: inval }),
  };
}

export function useExcluirOrcamento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc('excluir_orcamento', { p_orc: id }); if (error) throw new Error(error.message); },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['orcamentos'] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); },
  });
}
