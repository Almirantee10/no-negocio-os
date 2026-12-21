import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { uuid } from '../uuid';
import { useSessao } from './sessao';
import type { Item } from '../money';
import { itensParaRpc } from '../../components/SeletorItens';
import type { StatusOs } from '../os';

export type Os = { id: string; numero: number; cliente_id: string; equipamento_id: string | null; endereco_id: string | null; tipo_id: string | null; categoria_id: string | null; tecnico_id: string | null; status: StatusOs; prioridade: string; descricao: string | null; defeito: string | null; diagnostico: string | null; servico: string | null; relatorio: string | null; recomendacoes: string | null; previsto_em: string | null; iniciado_em: string | null; finalizado_em: string | null; garantia_dias: number | null; desconto: number; forma_pagamento: string | null; condicoes_pagamento: string | null; km: number | null; deslocamento_min: number | null; assinatura_cliente_path: string | null; assinatura_tecnico_path: string | null; criado_em: string;
  usa_fluxo: boolean; encerrado_em: string | null; pausado_em: string | null; pausa_total_seg: number; etapa_atual: number; loc_inicio: { lat: number; lng: number; em: string } | null;
  obs_iniciais: string | null; pecas_trocadas: string | null; materiais_usados: string | null; obs_tecnicas: string | null; servicos_adicionais: string | null;
  assinatura_cliente_em: string | null; assinatura_tecnico_em: string | null; versao: number };
export type Pausa = { id: string; inicio: string; fim: string | null };
export type Ajuste = { id: string; campo: string; antes: string | null; depois: string; justificativa: string; em: string };

export function useListaOs(status: string | null, busca: string) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['os', 'lista', empresa?.id, status, busca], enabled: !!empresa,
    queryFn: async () => {
      let q = supabase.from('ordens_servico').select('id,numero,status,descricao,previsto_em,criado_em,prioridade,clientes(nome)').order('numero', { ascending: false }).limit(100);
      if (status) q = q.eq('status', status);
      const n = Number(busca.replace('#', '')); if (busca.trim() && Number.isInteger(n)) q = q.eq('numero', n);
      const { data, error } = await q; if (error) throw error;
      let rows = (data ?? []) as any[];
      if (busca.trim() && !Number.isInteger(n)) rows = rows.filter((r) => (r.clientes?.nome ?? '').toLowerCase().includes(busca.trim().toLowerCase()));
      return rows;
    },
  });
}

export function useOs(id?: string) {
  const { pode } = useSessao();
  return useQuery({
    queryKey: ['os', id], enabled: !!id,
    queryFn: async () => {
      const [o, it, tot, hist, mid, pa, aj, ver] = await Promise.all([
        supabase.from('ordens_servico').select('*, clientes(id,nome,whatsapp), equipamentos(nome,marca,modelo)').eq('id', id!).single(),
        supabase.from('os_itens').select('*').eq('os_id', id!).order('criado_em'),
        supabase.from('os_totais').select('*').eq('os_id', id!).single(),
        supabase.from('os_historico').select('*').eq('os_id', id!).order('em', { ascending: false }),
        supabase.from('os_midias').select('*').eq('os_id', id!).order('criado_em'),
        supabase.from('os_pausas').select('id,inicio,fim').eq('os_id', id!).order('inicio'),
        supabase.from('os_ajustes_tempo').select('id,campo,antes,depois,justificativa,em').eq('os_id', id!).order('em', { ascending: false }),
        supabase.from('os_versoes').select('id,versao,motivo,em').eq('os_id', id!).order('versao', { ascending: false }),
      ]);
      if (o.error) throw o.error;
      const osd = o.data as any;
      const [tp, en] = await Promise.all([
        osd.tipo_id ? supabase.from('tipos_atendimento').select('nome').eq('id', osd.tipo_id).maybeSingle() : Promise.resolve({ data: null }),
        osd.endereco_id ? supabase.from('enderecos').select('logradouro,numero,complemento,bairro,cidade,uf').eq('id', osd.endereco_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      let conta: any = null;
      if (pode('financeiro.ver')) {
        const c = await supabase.from('contas_receber').select('id,valor_total, parcelas(id,numero,valor,vencimento,pago,status,pagamentos(id,valor,forma,pago_em))').eq('os_id', id!).maybeSingle();
        conta = c.data;
        if (conta) conta.parcelas = [...(conta.parcelas ?? [])].sort((a: any, b: any) => a.numero - b.numero);
      }
      return { os: o.data as any as Os & { clientes: { id: string; nome: string; whatsapp: string | null }; equipamentos: { nome: string; marca: string | null; modelo: string | null } | null }, itens: (it.data ?? []) as any[], totais: tot.data as any, historico: (hist.data ?? []) as any[], midias: (mid.data ?? []) as any[], conta, pausas: (pa.data ?? []) as Pausa[], ajustes: (aj.data ?? []) as Ajuste[], versoes: (ver.data ?? []) as { id: string; versao: number; motivo: string; em: string }[], tipo: (tp.data as any)?.nome as string | undefined, endereco: en.data as { logradouro: string | null; numero: string | null; complemento: string | null; bairro: string | null; cidade: string | null; uf: string | null } | null };
    },
  });
}

export function useTiposECategorias() {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['tipos-cat', empresa?.id], enabled: !!empresa, staleTime: 60_000,
    queryFn: async () => {
      const [t, c] = await Promise.all([supabase.from('tipos_atendimento').select('id,nome').eq('ativo', true).order('nome'), supabase.from('categorias_servico').select('id,nome').eq('ativo', true).order('nome')]);
      return { tipos: (t.data ?? []) as { id: string; nome: string }[], categorias: (c.data ?? []) as { id: string; nome: string }[] };
    },
  });
}

export function useOsMutations() {
  const { empresa, session } = useSessao(); const qc = useQueryClient();
  const inval = () => { void qc.invalidateQueries({ queryKey: ['os'] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); void qc.invalidateQueries({ queryKey: ['financeiro'] }); };
  return {
    criar: useMutation({
      mutationFn: async (v: Partial<Os> & { cliente_id: string }) => {
        const id = uuid();
        const { error } = await supabase.from('ordens_servico').insert({ ...v, id, empresa_id: empresa!.id, tecnico_id: v.tecnico_id ?? session!.user.id });
        if (error) throw new Error(error.code === '42501' ? 'Você não tem permissão para abrir O.S.' : 'Não foi possível abrir a O.S.');
        return id;
      }, onSuccess: inval }),
    atualizar: useMutation({
      mutationFn: async ({ id, campos }: { id: string; campos: Record<string, unknown> }) => { const { error } = await supabase.from('ordens_servico').update(campos).eq('id', id); if (error) throw new Error('Não foi possível salvar as alterações.'); },
      onSuccess: inval }),
    status: useMutation({
      mutationFn: async ({ id, para, nota, iniciar }: { id: string; para: StatusOs; nota?: string; iniciar?: boolean }) => {
        if (iniciar) await supabase.from('ordens_servico').update({ iniciado_em: new Date().toISOString() }).eq('id', id).is('iniciado_em', null);
        const { error } = await supabase.rpc('mudar_status', { p_os: id, p_para: para, p_nota: nota ?? null });
        if (error) throw new Error(error.message.includes('inválida') ? 'Mudança de status não permitida.' : 'Não foi possível mudar o status.');
      }, onSuccess: inval }),
    itens: useMutation({
      mutationFn: async ({ id, itens, desconto }: { id: string; itens: Item[]; desconto: number }) => {
        const r = await supabase.rpc('salvar_itens_os', { p_os: id, p_itens: itensParaRpc(itens) }); if (r.error) throw new Error('Não foi possível salvar os itens.');
        const u = await supabase.from('ordens_servico').update({ desconto }).eq('id', id); if (u.error) throw new Error('Não foi possível salvar o desconto.');
      }, onSuccess: inval }),
    finalizar: useMutation({
      mutationFn: async ({ id, vencimento, parcelas }: { id: string; vencimento: string; parcelas: number }) => {
        const { data, error } = await supabase.rpc('finalizar_os', { p_os: id, p_vencimento: vencimento, p_parcelas: parcelas });
        if (error) throw new Error(error.message.replace(/^.*?: /, '').slice(0, 160) || 'Não foi possível finalizar.');
        return data as string | null;
      }, onSuccess: inval }),
    pagar: useMutation({
      mutationFn: async ({ parcela, valor, forma }: { parcela: string; valor: number; forma: string }) => {
        const { error } = await supabase.rpc('registrar_pagamento', { p_parcela: parcela, p_valor: valor, p_forma: forma });
        if (error) throw new Error(error.message.includes('maior que o saldo') ? 'Valor maior que o saldo da parcela.' : 'Não foi possível registrar o pagamento.');
      }, onSuccess: inval }),
    midia: useMutation({
      mutationFn: async ({ os, uri, tipo, fase, mime, legenda }: { os: string; uri: string; tipo: 'foto' | 'audio' | 'video'; fase: 'antes' | 'depois' | 'outro'; mime: string; legenda?: string }) => {
        const buf = await (await fetch(uri)).arrayBuffer();
        const ext = mime.split('/')[1]?.split(';')[0] ?? 'bin'; const path = `${empresa!.id}/${os}/${uuid()}.${ext}`;
        const up = await supabase.storage.from('midias').upload(path, buf, { contentType: mime }); if (up.error) throw new Error('Falha ao enviar o arquivo.');
        const { error } = await supabase.from('os_midias').insert({ empresa_id: empresa!.id, os_id: os, tipo, fase, path, legenda: legenda?.trim() || null }); if (error) throw new Error('Arquivo enviado, mas não foi vinculado à O.S.');
      }, onSuccess: inval }),
    iniciar: useMutation({
      mutationFn: async ({ id, lat, lng }: { id: string; lat?: number | null; lng?: number | null }) => {
        const { error } = await supabase.rpc('os_iniciar', { p_os: id, p_lat: lat ?? null, p_lng: lng ?? null }); if (error) throw new Error('Não foi possível iniciar o atendimento.');
      }, onSuccess: inval }),
    pausar: useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('os_pausar', { p_os: id }); if (error) throw new Error('Não foi possível pausar o atendimento.'); }, onSuccess: inval }),
    retomar: useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('os_retomar', { p_os: id }); if (error) throw new Error('Não foi possível retomar o atendimento.'); }, onSuccess: inval }),
    encerrar: useMutation({
      mutationFn: async (id: string) => { const { data, error } = await supabase.rpc('os_encerrar', { p_os: id }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível encerrar o atendimento.'); return data as { encerrado_em: string; pausa_seg: number; trabalhado_seg: number }; },
      onSuccess: inval }),
    ajustarTempo: useMutation({
      mutationFn: async ({ id, campo, novo, justificativa }: { id: string; campo: 'iniciado_em' | 'encerrado_em'; novo: string; justificativa: string }) => {
        const { error } = await supabase.rpc('os_ajustar_tempo', { p_os: id, p_campo: campo, p_novo: novo, p_justificativa: justificativa }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível corrigir o horário.');
      }, onSuccess: inval }),
    legendaMidia: useMutation({
      mutationFn: async ({ id, legenda }: { id: string; legenda: string }) => { const { error } = await supabase.from('os_midias').update({ legenda: legenda.trim() || null }).eq('id', id); if (error) throw new Error('Não foi possível salvar a descrição.'); },
      onSuccess: inval }),
    excluirMidia: useMutation({
      mutationFn: async ({ id, path }: { id: string; path: string }) => {
        const { error } = await supabase.from('os_midias').delete().eq('id', id); if (error) throw new Error('Não foi possível excluir a foto.');
        await supabase.storage.from('midias').remove([path]).catch(() => undefined);
      }, onSuccess: inval }),
    reabrir: useMutation({
      mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => { const { data, error } = await supabase.rpc('os_reabrir', { p_os: id, p_motivo: motivo }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível reabrir.'); return data as number; },
      onSuccess: inval }),
    etapa: useMutation({
      mutationFn: async ({ id, etapa }: { id: string; etapa: number }) => { await supabase.from('ordens_servico').update({ etapa_atual: etapa }).eq('id', id); },
      onSuccess: () => { void qc.invalidateQueries({ queryKey: ['os'] }); } }),
    assinatura: useMutation({
      mutationFn: async ({ os, quem, svg }: { os: string; quem: 'cliente' | 'tecnico'; svg: string }) => {
        const path = `${empresa!.id}/${os}/assinatura-${quem}-${Date.now()}.svg`;
        const up = await supabase.storage.from('midias').upload(path, new Blob([svg], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' }); if (up.error) throw new Error('Falha ao salvar a assinatura.');
        const { error } = await supabase.from('ordens_servico').update({ [`assinatura_${quem}_path`]: path, [`assinatura_${quem}_em`]: new Date().toISOString() }).eq('id', os); if (error) throw new Error('Assinatura enviada, mas não vinculada.');
      }, onSuccess: inval }),
  };
}

export async function urlAssinada(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('midias').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export function useExcluirOs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (osId: string) => {
      const { data: m } = await supabase.from('os_midias').select('path').eq('os_id', osId);
      const { error } = await supabase.rpc('excluir_os', { p_os: osId });
      if (error) throw new Error(error.message);
      const paths = (m ?? []).map((x: any) => x.path).filter(Boolean);
      if (paths.length) await supabase.storage.from('midias').remove(paths).catch(() => undefined);
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['os'] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); void qc.invalidateQueries({ queryKey: ['financeiro'] }); void qc.invalidateQueries({ queryKey: ['agenda'] }); void qc.invalidateQueries({ queryKey: ['orcamentos'] }); },
  });
}
