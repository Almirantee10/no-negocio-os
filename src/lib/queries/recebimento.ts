import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import { MODELOS_PADRAO, type ItemChecklist } from '../recebimento';

export type Recebimento = { os_id: string; protocolo: string; tipo_equipamento: string; acessorios: string | null; bloqueio_tela: boolean; obs_bloqueio: string | null; estado_geral: string | null; itens: ItemChecklist[]; recebido_em: string; assinatura_path: string | null; assinatura_em: string | null };

export function useRecebimento(osId: string) {
  return useQuery({ queryKey: ['recebimento', osId], queryFn: async () => {
    const { data, error } = await supabase.from('os_recebimento').select('os_id,protocolo,tipo_equipamento,acessorios,bloqueio_tela,obs_bloqueio,estado_geral,itens,recebido_em,assinatura_path,assinatura_em').eq('os_id', osId).maybeSingle();
    if (error) throw error; return data as Recebimento | null; } });
}
export function useModelos() {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['checklist-modelos', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from('checklist_modelos').select('tipo_equipamento,itens'); if (error) throw error;
    const mapa: Record<string, string[]> = { ...MODELOS_PADRAO };
    for (const r of data ?? []) mapa[r.tipo_equipamento as string] = (r.itens as string[]) ?? [];
    return { mapa, personalizados: new Set((data ?? []).map((r) => r.tipo_equipamento as string)) }; } });
}
export function useAssinaturaEntrada(osId: string) {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({ mutationFn: async (svg: string) => {
    const path = `${empresa!.id}/${osId}/entrada-${Date.now()}.svg`;
    const up = await supabase.storage.from('midias').upload(path, new Blob([svg], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' }); if (up.error) throw new Error('Falha ao salvar a assinatura.');
    const { error } = await supabase.from('os_recebimento').update({ assinatura_path: path }).eq('os_id', osId); if (error) throw new Error('Assinatura enviada, mas não vinculada ao recebimento.');
  }, onSuccess: () => qc.invalidateQueries({ queryKey: ['recebimento', osId] }) });
}
export function useRecebimentoMut() {
  const { empresa } = useSessao(); const qc = useQueryClient();
  const salvar = useMutation({
    mutationFn: async (v: { os_id: string; existe: boolean; tipo_equipamento: string; acessorios: string | null; bloqueio_tela: boolean; obs_bloqueio: string | null; estado_geral: string | null; itens: ItemChecklist[] }) => {
      const { os_id, existe, ...c } = v;
      const q = existe ? supabase.from('os_recebimento').update(c).eq('os_id', os_id) : supabase.from('os_recebimento').insert({ ...c, os_id, empresa_id: empresa!.id, protocolo: 'pendente' });
      const { error } = await q; if (error) throw new Error(error.message.includes('encerrada') ? 'A O.S. está encerrada; o recebimento não pode mais mudar.' : 'Não foi possível salvar o recebimento.');
    }, onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ['recebimento', v.os_id] }) });
  const salvarModelo = useMutation({
    mutationFn: async (v: { tipo: string; itens: string[] | null }) => {
      if (v.itens === null) { const { error } = await supabase.from('checklist_modelos').delete().eq('empresa_id', empresa!.id).eq('tipo_equipamento', v.tipo); if (error) throw new Error('Não foi possível restaurar o modelo.'); return; }
      const { error } = await supabase.from('checklist_modelos').upsert({ empresa_id: empresa!.id, tipo_equipamento: v.tipo, itens: v.itens, atualizado_em: new Date().toISOString() }, { onConflict: 'empresa_id,tipo_equipamento' });
      if (error) throw new Error('Não foi possível salvar o modelo.');
    }, onSuccess: () => qc.invalidateQueries({ queryKey: ['checklist-modelos'] }) });
  return { salvar, salvarModelo };
}
