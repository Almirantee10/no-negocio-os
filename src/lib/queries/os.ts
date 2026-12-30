import { infoDeContas } from '../naoRecebidas';
import React from 'react';
import { prepararFotoPainel } from '../prepararFoto';
import { juntarFotos } from '../fotosKm';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { uuid } from '../uuid';
import { useSessao } from './sessao';
import type { Item } from '../money';
import { itensParaRpc } from '../../components/SeletorItens';
import type { StatusOs } from '../os';
import { salvarBlob, lerBlob, apagarBlob } from '../blobStore';
import { lerFila, enfileirar, ehErroRede, estaOnline, type ItemFila } from '../outbox';

// Executores idempotentes (usados online e no reenvio da fila). Falha de rede sai com .rede = true.
function falha(error: any, msg: string): never { const e: any = new Error(msg); e.rede = ehErroRede(error); e.code = error?.code; throw e; }
/** Confere se a O.S. mudou no servidor depois da última leitura do aparelho (outra pessoa mexeu). Devolve o carimbo atual. */
async function conferirConflito(i: { osId?: string; base?: string | null; forcar?: boolean }, osId: string): Promise<void> {
  if (!i.base || i.forcar) return;
  const r = await supabase.from('ordens_servico').select('atualizado_em').eq('id', osId).maybeSingle(); if (r.error) falha(r.error, 'Não foi possível conferir a O.S.');
  if (r.data && new Date(r.data.atualizado_em).getTime() > new Date(i.base).getTime() + 1000) { const e: any = new Error('Esta O.S. foi alterada por outra pessoa (ou em outro aparelho) depois da sua última leitura. Escolha entre enviar a sua versão por cima ou descartar.'); e.code = 'conflito'; throw e; }
}
async function carimbo(osId: string): Promise<string | undefined> { const r = await supabase.from('ordens_servico').select('atualizado_em').eq('id', osId).maybeSingle(); return r.data?.atualizado_em ?? undefined; }
async function execCriar(p: { os: Record<string, unknown>; itens?: Record<string, unknown>[] }) {
  const { error } = await supabase.from('ordens_servico').insert(p.os);
  if (error && error.code !== '23505') falha(error, error.code === '42501' ? 'Você não tem permissão para abrir O.S.' : 'Não foi possível abrir a O.S.');
  if (p.itens?.length) { const r = await supabase.from('os_itens').upsert(p.itens, { onConflict: 'id', ignoreDuplicates: true }); if (r.error) falha(r.error, 'A O.S. foi aberta, mas não foi possível salvar os serviços.'); }
}
async function execAtualizar(p: { id: string; campos: Record<string, unknown> }) { const { error } = await supabase.from('ordens_servico').update(p.campos).eq('id', p.id); if (error) falha(error, 'Não foi possível salvar as alterações.'); }
async function execItens(p: { id: string; itens: Item[]; desconto: number; acrescimo?: number; valor_negociado?: number | null }) {
  const r = await supabase.rpc('salvar_itens_os', { p_os: p.id, p_itens: itensParaRpc(p.itens) }); if (r.error) falha(r.error, 'Não foi possível salvar os itens.');
  const u = await supabase.from('ordens_servico').update({ desconto: p.desconto, acrescimo: p.acrescimo ?? 0, valor_negociado: p.valor_negociado ?? null }).eq('id', p.id); if (u.error) falha(u.error, u.error.message.includes('permissão') || u.error.message.includes('limite') ? u.error.message.replace(/^.*?: /, '') : 'Não foi possível salvar o valor final.');
}
async function execMidia(p: { id: string; os: string; empresa: string; path: string; blobId: string; tipo: string; fase: string; mime: string; legenda?: string; finalidade?: string | null }) {
  const buf = await lerBlob(p.blobId); if (!buf) { const e: any = new Error('O arquivo salvo neste aparelho não foi encontrado. Descarte e anexe de novo.'); e.code = 'blob'; throw e; }
  if (p.tipo === 'foto') { const { data } = await supabase.rpc('os_fotos_uso', { p_os: p.os }); const r = (data ?? [])[0] as FotosUso | undefined; if (r && r.usadas >= r.limite) { const e: any = new Error(msgLimiteFotos(r.limite, r.plano)); e.code = 'limite'; throw e; } }
  const up = await supabase.storage.from('midias').upload(p.path, buf, { contentType: p.mime, upsert: true }); if (up.error) falha(up.error, 'Falha ao enviar o arquivo.');
  const { error } = await supabase.from('os_midias').insert({ id: p.id, empresa_id: p.empresa, os_id: p.os, tipo: p.tipo, fase: p.fase, path: p.path, legenda: p.legenda?.trim() || null, finalidade: p.finalidade ?? null });
  if (error && error.code !== '23505') falha(error, /LOS81/.test(error.message) ? error.message.replace(/^.*LOS81: ?/, '') : 'Não foi possível vincular o arquivo à O.S.');
  await apagarBlob(p.blobId);
}
async function execAssinatura(p: { os: string; empresa: string; quem: 'cliente' | 'tecnico'; svg: string; path: string; assinadoEm: string; nome?: string | null; doc?: string | null; por?: string | null }) {
  // Registra no próprio arquivo quando foi assinado (hora do aparelho) e quando chegou ao servidor, para ficar claro em caso de envio atrasado.
  const recebido = new Date().toISOString(); const svg = p.svg.replace(/<svg/, `<!-- assinado-no-aparelho-em: ${p.assinadoEm}; recebido-pelo-servidor-em: ${recebido} -->\n<svg`);
  const up = await supabase.storage.from('midias').upload(p.path, new Blob([svg], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml', upsert: true }); if (up.error) falha(up.error, 'Falha ao salvar a assinatura.');
  const { error } = await supabase.from('ordens_servico').update({ [`assinatura_${p.quem}_path`]: p.path, [`assinatura_${p.quem}_em`]: p.assinadoEm, ...(p.quem === 'cliente' ? { assinatura_cliente_nome: p.nome?.trim() || null, assinatura_cliente_doc: p.doc?.replace(/\D/g, '') || null } : { assinatura_tecnico_por: p.por ?? null }) }).eq('id', p.os); if (error) falha(error, 'Assinatura enviada, mas não vinculada.');
}
async function execStatus(p: { id: string; para: StatusOs; nota?: string; iniciar?: boolean }) {
  const atual = await supabase.from('ordens_servico').select('status').eq('id', p.id).maybeSingle(); if (atual.error) falha(atual.error, 'Não foi possível mudar o status.');
  if (atual.data?.status === p.para) return; // já aplicado (reenvio)
  if (p.iniciar) await supabase.from('ordens_servico').update({ iniciado_em: new Date().toISOString() }).eq('id', p.id).is('iniciado_em', null);
  const { error } = await supabase.rpc('mudar_status', { p_os: p.id, p_para: p.para, p_nota: p.nota ?? null });
  if (error) falha(error, error.message.includes('inválida') ? 'Mudança de status não permitida.' : 'Não foi possível mudar o status.');
}
export async function executarItemFila(i: ItemFila): Promise<string | void> {
  if (i.tipo === 'os.criar') return execCriar(i.payload); if (i.tipo === 'os.midia') return execMidia(i.payload);
  if (i.tipo === 'os.assinatura') return execAssinatura(i.payload);
  if (i.tipo === 'os.status') { const a = await supabase.from('ordens_servico').select('status').eq('id', i.osId).maybeSingle(); if (a.data?.status === i.payload.para) return carimbo(i.osId); }
  await conferirConflito(i, i.osId);
  if (i.tipo === 'os.atualizar') await execAtualizar(i.payload); else if (i.tipo === 'os.itens') await execItens(i.payload); else await execStatus(i.payload);
  return carimbo(i.osId);
}
/** Roda agora se há internet; sem internet (ou queda no meio) guarda na fila do aparelho. Devolve true se ficou na fila. */
async function rodarOuGuardar(tipo: ItemFila['tipo'], osId: string, payload: any, resumo: string, rodar: () => Promise<void>, base?: string | null): Promise<boolean> {
  if (estaOnline()) { try { await rodar(); return false; } catch (e: any) { if (!ehErroRede(e)) throw e; } }
  await enfileirar(tipo, osId, payload, resumo, base); return true;
}

export type Os = { tipo_negocio?: string; modalidade?: string; categoria_equipamento_id?: string | null; tipo_equipamento_id?: string | null; equip_marca?: string | null; equip_modelo?: string | null; id: string; numero: number; cliente_id: string; equipamento_id: string | null; endereco_id: string | null; tipo_id: string | null; categoria_id: string | null; tecnico_id: string | null; status: StatusOs; prioridade: string; descricao: string | null; defeito: string | null; diagnostico: string | null; servico: string | null; relatorio: string | null; recomendacoes: string | null; previsto_em: string | null; iniciado_em: string | null; finalizado_em: string | null; garantia_dias: number | null; desconto: number; forma_pagamento: string | null; condicoes_pagamento: string | null; km: number | null; deslocamento_min: number | null; assinatura_cliente_path: string | null; assinatura_tecnico_path: string | null; criado_em: string;
  modo_horas: 'automatico' | 'manual_horarios' | 'manual_total' | 'sem'; horas_manual_seg: number | null; modo_km: 'inicial_final' | 'total' | 'sem'; valor_hora: number | null; valor_km: number | null; cobrar_hora: boolean | null; cobrar_km: boolean | null; orcamento_id: string | null;
  horas_anteriores_seg?: number; usa_fluxo: boolean; encerrado_em: string | null; pausado_em: string | null; pausa_total_seg: number; etapa_atual: number; loc_inicio: { lat: number; lng: number; em: string } | null;
  obs_iniciais: string | null; pecas_trocadas: string | null; materiais_usados: string | null; obs_tecnicas: string | null; servicos_adicionais: string | null;
  assinatura_cliente_em: string | null; assinatura_tecnico_em: string | null; assinatura_cliente_nome?: string | null; assinatura_cliente_doc?: string | null; assinatura_tecnico_por?: string | null; versao: number };
export type Pausa = { id: string; inicio: string; fim: string | null; motivo: string | null; user_id: string | null };
export type Alteracao = { id: string; campo: string; antes: string | null; depois: string | null; justificativa: string | null; em: string; user_id: string | null };
export type Apontamento = { id: string; inicio: string; fim: string; pausa_seg: number; trabalhado_seg: number; tipo: 'automatico' | 'manual'; valor_hora: number | null; obs: string | null };
export type Deslocamento = { id: string; veiculo: string | null; km_ini: number | null; km_fim: number | null; km_total: number; valor_km: number | null; obs: string | null; criado_em: string; foto_ini_path: string | null; foto_ini_em: string | null; foto_fim_path: string | null; foto_fim_em: string | null };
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

export type AjusteFin = { id: string; user_id: string | null; valor_anterior: number | null; valor_novo: number | null; desconto: number; acrescimo: number; criado_em: string };
export function useAjustesFin(osId?: string) {
  return useQuery({ queryKey: ['os', 'ajustes-fin', osId], enabled: !!osId, queryFn: async () => {
    const { data, error } = await supabase.from('os_ajustes_financeiros').select('id,user_id,valor_anterior,valor_novo,desconto,acrescimo,criado_em').eq('os_id', osId!).order('criado_em', { ascending: false }).limit(20);
    if (error) throw new Error('Não foi possível carregar o histórico de ajustes.'); return (data ?? []) as AjusteFin[];
  } });
}


export type FotosUso = { usadas: number; limite: number; plano: string | null };
export const msgLimiteFotos = (limite: number, plano?: string | null) => `Limite de ${limite} fotos por O.S. atingido${plano === 'pro' ? ' no plano PRO. Contrate o plano MASTER para até 20 fotos por O.S.' : '.'} Remova uma foto para anexar outra.`;
export function useFotosUso(osId?: string) {
  return useQuery({ queryKey: ['os-fotos-uso', osId], enabled: !!osId, queryFn: async () => {
    const { data, error } = await supabase.rpc('os_fotos_uso', { p_os: osId! }); if (error) throw error; const r = (data ?? [])[0]; return (r ?? null) as FotosUso | null;
  } });
}
async function conferirLimiteFotos(os: string) {
  const { data } = await supabase.rpc('os_fotos_uso', { p_os: os }); const r = (data ?? [])[0] as FotosUso | undefined;
  if (r && r.usadas >= r.limite) throw new Error(msgLimiteFotos(r.limite, r.plano));
}

export function useOs(id?: string) {
  const { pode } = useSessao();
  return useQuery({
    queryKey: ['os', id], enabled: !!id,
    queryFn: async () => {
      const [o, it, tot, hist, mid, pa, aj, ver, alt, des, apo, tt] = await Promise.all([
        supabase.from('ordens_servico').select('*, clientes(id,nome,whatsapp), equipamentos(nome,marca,modelo)').eq('id', id!).single(),
        supabase.from('os_itens').select('*').eq('os_id', id!).order('criado_em'),
        supabase.from('os_totais').select('*').eq('os_id', id!).single(),
        supabase.from('os_historico').select('*').eq('os_id', id!).order('em', { ascending: false }),
        supabase.from('os_midias').select('*').eq('os_id', id!).order('criado_em'),
        supabase.from('os_pausas').select('id,inicio,fim,motivo,user_id').eq('os_id', id!).order('inicio'),
        supabase.from('os_ajustes_tempo').select('id,campo,antes,depois,justificativa,em').eq('os_id', id!).order('em', { ascending: false }),
        supabase.from('os_versoes').select('id,versao,motivo,em').eq('os_id', id!).order('versao', { ascending: false }),
        supabase.from('os_alteracoes').select('id,campo,antes,depois,justificativa,em,user_id').eq('os_id', id!).order('em', { ascending: false }),
        supabase.from('os_deslocamentos').select('id,veiculo,km_ini,km_fim,km_total,valor_km,obs,criado_em,foto_ini_path,foto_ini_em,foto_fim_path,foto_fim_em').eq('os_id', id!).order('criado_em'),
        supabase.from('os_apontamentos').select('id,inicio,fim,pausa_seg,trabalhado_seg,tipo,valor_hora,obs,user_id').eq('os_id', id!).order('inicio'),
        supabase.from('os_tempos_tecnico').select('tecnico_id').eq('os_id', id!),
      ]);
      if (o.error) throw o.error;
      const osd = o.data as any;
      const [tp, en] = await Promise.all([
        osd.tipo_id ? supabase.from('tipos_atendimento').select('nome').eq('id', osd.tipo_id).maybeSingle() : Promise.resolve({ data: null }),
        osd.endereco_id ? supabase.from('enderecos').select('logradouro,numero,complemento,bairro,cidade,uf').eq('id', osd.endereco_id).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      let conta: any = null;
      if (pode('financeiro.ver')) {
        const c = await supabase.from('contas_receber').select('id,valor_total, parcelas(id,numero,valor,vencimento,pago,status,pagamentos(id,valor,forma,pago_em,desconto,juros,obs,estorno_de,estorno_motivo,comprovante_path))').eq('os_id', id!).maybeSingle();
        conta = c.data;
        if (conta) conta.parcelas = [...(conta.parcelas ?? [])].sort((a: any, b: any) => a.numero - b.numero);
      }
      const participantes = [...new Set([...(tt.data ?? []).map((x: any) => x.tecnico_id), ...(apo.data ?? []).map((x: any) => x.user_id)].filter(Boolean))] as string[];
      return { participantes, os: o.data as any as Os & { clientes: { id: string; nome: string; whatsapp: string | null }; equipamentos: { nome: string; marca: string | null; modelo: string | null } | null }, itens: (it.data ?? []) as any[], totais: tot.data as any, historico: (hist.data ?? []) as any[], midias: juntarFotos((mid.data ?? []) as any[], (des.data ?? []) as any[]) as any[], conta, apontamentos: (apo.data ?? []) as Apontamento[], pausas: (pa.data ?? []) as Pausa[], ajustes: (aj.data ?? []) as Ajuste[], alteracoes: (alt.data ?? []) as Alteracao[], deslocamentos: ((des.data ?? []) as any[]).map((d) => ({ ...d, km_ini: d.km_ini === null ? null : Number(d.km_ini), km_fim: d.km_fim === null ? null : Number(d.km_fim), km_total: Number(d.km_total) })) as Deslocamento[], versoes: (ver.data ?? []) as { id: string; versao: number; motivo: string; em: string }[], tipo: (tp.data as any)?.nome as string | undefined, endereco: en.data as { logradouro: string | null; numero: string | null; complemento: string | null; bairro: string | null; cidade: string | null; uf: string | null } | null };
    },
  });
}

export function useTiposECategorias() {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['tipos-cat', empresa?.id, (empresa as any)?.tipos_negocio?.join(',')], enabled: !!empresa, staleTime: 60_000,
    queryFn: async () => {
      const [t, c, sv] = await Promise.all([supabase.from('tipos_atendimento').select('id,nome,segmentos,categorias_ids,tipos_equipamento_ids').eq('ativo', true).order('ordem').order('nome'), supabase.from('categorias_servico').select('id,nome,segmentos').eq('ativo', true).order('ordem').order('nome'), supabase.from('servicos_catalogo').select('id,nome,descricao,categoria_id,tipos_ids,tipos_equipamento_ids,categorias_ids,valor_padrao,custo_estimado,unidade,garantia_dias,segmentos').eq('ativo', true).order('ordem').order('nome')]);
      return { tipos: (t.data ?? []) as { id: string; nome: string; segmentos: string[] }[], categorias: (c.data ?? []) as { id: string; nome: string; segmentos: string[] }[], servicos: (sv.data ?? []) as { id: string; nome: string; descricao: string | null; categoria_id: string | null; tipos_ids: string[]; tipos_equipamento_ids: string[]; valor_padrao: number; unidade: string; garantia_dias: number; segmentos: string[] }[] };
    },
  });
}

const baseDe = (qc: ReturnType<typeof useQueryClient>, id: string): string | null => (qc.getQueryData<any>(['os', id])?.os?.atualizado_em as string | undefined) ?? null;
export function useOsMutations() {
  const { empresa, session } = useSessao(); const qc = useQueryClient();
  const inval = () => { void qc.invalidateQueries({ queryKey: ['os-fotos-uso'] }); void qc.invalidateQueries({ queryKey: ['os'] }); void qc.invalidateQueries({ queryKey: ['timer-ativo'] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); void qc.invalidateQueries({ queryKey: ['financeiro'] }); };
  return {
    criar: useMutation({
      mutationFn: async (v: Partial<Os> & { cliente_id: string; _extras?: Record<string, unknown>[]; _clienteNome?: string }) => {
        const id = uuid(); const { _extras, _clienteNome, ...campos } = v as any;
        const itens = (_extras ?? []).map((x: Record<string, unknown>) => ({ ...x, id: uuid(), os_id: id, empresa_id: empresa!.id }));
        const payload = { os: { ...campos, id, empresa_id: empresa!.id, tecnico_id: v.tecnico_id ?? session!.user.id }, itens };
        const naFila = await rodarOuGuardar('os.criar', id, payload, `Nova O.S. — ${_clienteNome ?? 'cliente'}: ${String(v.descricao ?? '').slice(0, 60)}`, () => execCriar(payload));
        return { id, naFila };
      }, onSuccess: inval }),
    atualizar: useMutation({
      mutationFn: async ({ id, campos }: { id: string; campos: Record<string, unknown> }) => { await rodarOuGuardar('os.atualizar', id, { id, campos }, 'Alteração de dados da O.S.', () => execAtualizar({ id, campos }), baseDe(qc, id)); },
      onSuccess: inval }),
    status: useMutation({
      mutationFn: async (v: { id: string; para: StatusOs; nota?: string; iniciar?: boolean }) => { await rodarOuGuardar('os.status', v.id, v, `Mudança de status para ${v.para}`, () => execStatus(v), baseDe(qc, v.id)); }, onSuccess: inval }),
    itens: useMutation({
      mutationFn: async (v: { id: string; itens: Item[]; desconto: number; acrescimo?: number; valor_negociado?: number | null }) => { await rodarOuGuardar('os.itens', v.id, v, 'Itens e valores da O.S.', () => execItens(v), baseDe(qc, v.id)); }, onSuccess: inval }),
    finalizar: useMutation({
      mutationFn: async ({ id, vencimento, parcelas }: { id: string; vencimento: string; parcelas: number }) => {
        const { data, error } = await supabase.rpc('finalizar_os', { p_os: id, p_vencimento: vencimento, p_parcelas: parcelas });
        if (error) throw new Error(error.message.replace(/^.*?: /, '').slice(0, 160) || 'Não foi possível finalizar.');
        return data as string | null;
      }, onSuccess: inval }),
    definirPagamento: useMutation({
      mutationFn: async (v: { id: string; forma: string; condicao: string; venc: string | null; parcelas: number; obs: string }) => {
        const { data, error } = await supabase.rpc('os_definir_pagamento', { p_os: v.id, p_forma: v.forma, p_condicao: v.condicao, p_venc: v.venc, p_parcelas: v.parcelas, p_obs: v.obs });
        if (error) throw new Error(error.message.replace(/^.*?: /, '').slice(0, 200) || 'Não foi possível salvar as condições de pagamento.');
        return data as { parcelas_refeitas: boolean };
      }, onSuccess: () => { inval(); void qc.invalidateQueries({ queryKey: ['os-pag-hist'] }); void qc.invalidateQueries({ queryKey: ['financeiro'] }); } }),
    pagar: useMutation({
      mutationFn: async ({ parcela, valor, forma }: { parcela: string; valor: number; forma: string }) => {
        const { error } = await supabase.rpc('registrar_pagamento', { p_parcela: parcela, p_valor: valor, p_forma: forma });
        if (error) throw new Error(error.message.includes('maior que o saldo') ? 'Valor maior que o saldo da parcela.' : 'Não foi possível registrar o pagamento.');
      }, onSuccess: inval }),
    midia: useMutation({
      mutationFn: async ({ os, uri, tipo, fase, mime, legenda }: { os: string; uri: string; tipo: 'foto' | 'audio' | 'video'; fase: 'antes' | 'depois' | 'outro'; mime: string; legenda?: string }) => {
        const ext = mime.split('/')[1]?.split(';')[0] ?? 'bin'; const id = uuid(); const path = `${empresa!.id}/${os}/${uuid()}.${ext}`;
        if (estaOnline()) {
          try {
            if (tipo === 'foto') await conferirLimiteFotos(os);
            const buf = await (await fetch(uri)).arrayBuffer();
            const up = await supabase.storage.from('midias').upload(path, buf, { contentType: mime }); if (up.error) falha(up.error, 'Falha ao enviar o arquivo.');
            const { error } = await supabase.from('os_midias').insert({ id, empresa_id: empresa!.id, os_id: os, tipo, fase, path, legenda: legenda?.trim() || null });
            if (error) { await supabase.storage.from('midias').remove([path]); falha(error, /LOS81/.test(error.message) ? error.message.replace(/^.*LOS81: ?/, '') : 'Não foi possível vincular o arquivo à O.S.'); }
            return;
          } catch (e: any) { if (!ehErroRede(e)) throw e; }
        }
        // Sem conexão: respeita o limite do plano com o último valor conhecido + o que já está na fila, guarda o arquivo no aparelho e enfileira.
        const uso = qc.getQueryData<FotosUso | null>(['os-fotos-uso', os]); const naFila = lerFila().filter((x) => x.tipo === 'os.midia' && x.payload.os === os && x.payload.tipo === 'foto').length;
        if (tipo === 'foto' && uso && uso.usadas + naFila >= uso.limite) throw new Error(msgLimiteFotos(uso.limite, uso.plano));
        const blobId = uuid();
        try { await salvarBlob(blobId, uri); } catch { throw new Error('Sem internet e não foi possível guardar o arquivo neste aparelho (sem espaço?).'); }
        await enfileirar('os.midia', os, { id, os, empresa: empresa!.id, path, blobId, tipo, fase, mime, legenda }, `${tipo === 'foto' ? 'Foto' : tipo === 'audio' ? 'Áudio' : 'Vídeo'} da O.S. (${fase})`);
      }, onSuccess: inval }),
    fotoPainel: useMutation({
      mutationFn: async ({ os, uri: uri0, mime: mime0 }: { os: string; uri: string; mime: string }) => {
        const { uri, mime } = await prepararFotoPainel(uri0, mime0); // foto do odômetro: menor qualidade legível
        await conferirLimiteFotos(os); const buf = await (await fetch(uri)).arrayBuffer(); const ext = mime.split('/')[1]?.split(';')[0] ?? 'jpg'; const path = `${empresa!.id}/${os}/${uuid()}.${ext}`;
        const up = await supabase.storage.from('midias').upload(path, buf, { contentType: mime }); if (up.error) throw new Error('Falha ao enviar a foto do painel.');
        return path;
      } }),
    iniciar: useMutation({
      mutationFn: async ({ id, lat, lng }: { id: string; lat?: number | null; lng?: number | null }) => {
        const { error } = await supabase.rpc('os_iniciar', { p_os: id, p_lat: lat ?? null, p_lng: lng ?? null }); if (error) throw new Error('Não foi possível iniciar o atendimento.');
      }, onSuccess: inval }),
    novoApontamento: useMutation({
      mutationFn: async ({ id, lat, lng }: { id: string; lat?: number | null; lng?: number | null }) => {
        const { error } = await supabase.rpc('os_novo_apontamento', { p_os: id, p_lat: lat ?? null, p_lng: lng ?? null }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível iniciar um novo apontamento.');
      }, onSuccess: inval }),
    pausar: useMutation({ mutationFn: async (a: string | { id: string; motivo?: string }) => { const x = typeof a === 'string' ? { id: a } : a; const { error } = await supabase.rpc('os_pausar', { p_os: x.id, p_motivo: x.motivo ?? null }); if (error) throw new Error('Não foi possível pausar o atendimento.'); }, onSuccess: inval }),
    tecIniciar: useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('os_tec_iniciar', { p_os: id }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível iniciar o seu apontamento.'); }, onSuccess: inval }),
    tecPausar: useMutation({ mutationFn: async (a: string | { id: string; motivo?: string }) => { const x = typeof a === 'string' ? { id: a } : a; const { error } = await supabase.rpc('os_tec_pausar', { p_os: x.id, p_motivo: x.motivo ?? null }); if (error) throw new Error('Não foi possível pausar.'); }, onSuccess: inval }),
    tecRetomar: useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('os_tec_retomar', { p_os: id }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível retomar.'); }, onSuccess: inval }),
    tecEncerrar: useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('os_tec_encerrar', { p_os: id }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível encerrar.'); }, onSuccess: inval }),
    retomar: useMutation({ mutationFn: async (id: string) => { const { error } = await supabase.rpc('os_retomar', { p_os: id }); if (error) throw new Error('Não foi possível retomar o atendimento.'); }, onSuccess: inval }),
    encerrar: useMutation({
      mutationFn: async (id: string) => { const { data, error } = await supabase.rpc('os_encerrar', { p_os: id }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível encerrar o atendimento.'); return data as { encerrado_em: string; pausa_seg: number; trabalhado_seg: number }; },
      onSuccess: inval }),
    definirHoras: useMutation({
      mutationFn: async (a: { id: string; modo: string; inicio?: string | null; fim?: string | null; pausaSeg?: number | null; totalSeg?: number | null; justificativa?: string }) => {
        const { error } = await supabase.rpc('os_definir_horas', { p_os: a.id, p_modo: a.modo, p_inicio: a.inicio ?? null, p_fim: a.fim ?? null, p_pausa_seg: a.pausaSeg ?? null, p_total_seg: a.totalSeg ?? null, p_justificativa: a.justificativa ?? null });
        if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível salvar as horas.');
      }, onSuccess: inval }),
    editarPausa: useMutation({
      mutationFn: async (a: { id: string; inicio: string; fim: string; justificativa?: string }) => {
        const { error } = await supabase.rpc('os_editar_pausa', { p_pausa: a.id, p_inicio: a.inicio, p_fim: a.fim, p_justificativa: a.justificativa ?? null });
        if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível editar a pausa.');
      }, onSuccess: inval }),
    configKm: useMutation({
      mutationFn: async (a: { id: string; modo_km?: string; valor_hora?: number | null; valor_km?: number | null; cobrar_hora?: boolean | null; cobrar_km?: boolean | null }) => {
        const { id, ...resto } = a; const { error } = await supabase.from('ordens_servico').update(resto).eq('id', id); if (error) throw new Error('Não foi possível salvar.');
      },
      // Atualização otimista: o valor digitado aparece de imediato ao trocar de tópico, sem esperar a releitura do servidor.
      onMutate: (a) => { const { id, ...resto } = a; qc.setQueryData(['os', id], (d: any) => (d ? { ...d, os: { ...d.os, ...resto } } : d)); },
      onSuccess: inval }),
    salvarDesl: useMutation({
      mutationFn: async (a: { id?: string; empresa_id: string; os_id: string; veiculo: string | null; km_ini: number | null; km_fim: number | null; km_total: number; valor_km?: number | null; obs?: string | null; foto_ini_path?: string | null; foto_ini_em?: string | null; foto_fim_path?: string | null; foto_fim_em?: string | null }) => {
        const { id, ...row } = a; const r = id ? await supabase.from('os_deslocamentos').update(row).eq('id', id) : await supabase.from('os_deslocamentos').insert(row);
        if (r.error) throw new Error(/km_ordem/.test(r.error.message) ? 'O KM final não pode ser menor que o KM inicial.' : 'Não foi possível salvar o deslocamento.');
      }, onSuccess: inval }),
    apontarHoras: useMutation({
      mutationFn: async (a: { id: string; horas: number; minutos: number; valor: number | null; obs: string }) => {
        const { error } = await supabase.rpc('os_apontar_horas', { p_os: a.id, p_horas: a.horas, p_minutos: a.minutos, p_valor: a.valor, p_obs: a.obs || null }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível salvar o apontamento.');
      }, onSuccess: inval }),
    editarApont: useMutation({
      mutationFn: async (a: { id: string; valor?: number | null; horas?: number; minutos?: number; obs?: string }) => {
        const { error } = await supabase.rpc('os_apontamento_editar', { p_id: a.id, p_valor: a.valor ?? null, p_horas: a.horas ?? null, p_minutos: a.minutos ?? null, p_obs: a.obs ?? null }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível salvar o apontamento.');
      }, onSuccess: inval }),
    excluirApont: useMutation({
      mutationFn: async (id: string) => { const { error } = await supabase.rpc('os_apontamento_excluir', { p_id: id }); if (error) throw new Error('Não foi possível remover o apontamento.'); }, onSuccess: inval }),
    excluirDesl: useMutation({
      mutationFn: async (id: string) => { const { error } = await supabase.from('os_deslocamentos').delete().eq('id', id); if (error) throw new Error('Não foi possível remover o deslocamento.'); }, onSuccess: inval }),
    ajustarTempo: useMutation({
      mutationFn: async ({ id, campo, novo, justificativa }: { id: string; campo: 'iniciado_em' | 'encerrado_em'; novo: string; justificativa: string }) => {
        const { error } = await supabase.rpc('os_ajustar_tempo', { p_os: id, p_campo: campo, p_novo: novo, p_justificativa: justificativa }); if (error) throw new Error(error.message.replace(/^.*?: /, '') || 'Não foi possível corrigir o horário.');
      }, onSuccess: inval }),
    legendaMidia: useMutation({
      mutationFn: async ({ id, legenda }: { id: string; legenda: string }) => { const { error } = await supabase.from('os_midias').update({ legenda: legenda.trim() || null }).eq('id', id); if (error) throw new Error('Não foi possível salvar a descrição.'); },
      onSuccess: inval }),
    // Corrige finalidade, momento e descrição de uma foto do atendimento (a foto em si nunca muda).
    classificarMidia: useMutation({
      mutationFn: async ({ id, fase, legenda }: { id: string; fase: 'antes' | 'outro' | 'depois'; legenda: string }) => {
        const { error } = await supabase.from('os_midias').update({ fase, legenda: legenda.trim() || null }).eq('id', id); if (error) throw new Error('Não foi possível salvar a classificação da foto.');
      }, onSuccess: inval }),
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
      mutationFn: async ({ os, quem, svg, nome, doc }: { os: string; quem: 'cliente' | 'tecnico'; svg: string; nome?: string | null; doc?: string | null }) => {
        const payload = { os, empresa: empresa!.id, quem, svg, nome, doc, por: session?.user.id ?? null, path: `${empresa!.id}/${os}/assinatura-${quem}-${Date.now()}.svg`, assinadoEm: new Date().toISOString() };
        await rodarOuGuardar('os.assinatura', os, payload, `Assinatura do ${quem} (feita neste aparelho)`, () => execAssinatura(payload));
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

// ---- Quadro (Kanban) ----
export type OsKanban = { tipo_negocio?: string | null; andamento?: import('../kanban').AndamentoInterna | null; id: string; numero: number; descricao: string | null; status: StatusOs; prioridade: string; modalidade: string; previsto_em: string | null; criado_em: string; tipo_id: string | null; tecnico_id: string | null; iniciado_em: string | null; encerrado_em: string | null; pausado_em: string | null; pausa_total_seg: number; horas_manual_seg: number | null; modo_horas: string; clientes: { nome: string } | null; equipamentos: { nome: string } | null; tipos_atendimento: { nome: string } | null; total: number | null; status_fin?: string | null };
export function useKanban() {
  const { empresa, pode } = useSessao(); const qc = useQueryClient();
  React.useEffect(() => {
    if (!empresa) return;
    const ch = supabase.channel(`os-${empresa.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'ordens_servico', filter: `empresa_id=eq.${empresa.id}` }, () => { void qc.invalidateQueries({ queryKey: ['os', 'kanban'] }); }).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [empresa?.id, qc]);
  return useQuery({
    queryKey: ['os', 'kanban', empresa?.id], enabled: !!empresa,
    queryFn: async () => {
      const desde = new Date(Date.now() - 30 * 86400000).toISOString();
      const { data, error } = await supabase.from('ordens_servico').select('id,numero,descricao,status,prioridade,modalidade,previsto_em,criado_em,tipo_id,tecnico_id,iniciado_em,encerrado_em,pausado_em,pausa_total_seg,horas_manual_seg,modo_horas,atualizado_em,tipo_negocio,forma_pagamento,venc_pagamento,clientes(nome),equipamentos(nome,marca,modelo,serie),tipos_atendimento(nome)')
        .or(`status.not.in.(concluida,cancelada),atualizado_em.gte.${desde}`).order('numero', { ascending: false }).limit(400);
      if (error) throw error; const rows = (data ?? []) as any[];
      let tot: Record<string, number> = {};
      if (pode('financeiro.ver') && rows.length) { const { data: t } = await supabase.from('os_totais').select('os_id,total').in('os_id', rows.map((r) => r.id)); tot = Object.fromEntries((t ?? []).map((x: any) => [x.os_id, Number(x.total)])); }
      let sf: Record<string, string> = {};
      if (pode('financeiro.ver') && rows.length) { const { data: f } = await supabase.rpc('os_status_fin', { p_ids: rows.map((r) => r.id) }); sf = Object.fromEntries((f ?? []).map((x: any) => [x.os_id, x.status_fin])); }
      // Andamento da assistência (diagnóstico, orçamento, testes, retirada) para as colunas automáticas
      const and: Record<string, any> = {}; const idsI = rows.filter((r) => r.tipo_negocio === 'interna').map((r) => r.id);
      if (idsI.length) {
        const [d, oc, q, rt] = await Promise.all([
          supabase.from('os_diagnostico').select('os_id,resultado,defeito_constatado').in('os_id', idsI),
          supabase.from('orcamentos').select('os_id,status,aprovado_em').in('os_id', idsI).not('aprovado_em', 'is', null),
          supabase.from('os_qualidade').select('os_id,aprovado_em').in('os_id', idsI),
          supabase.from('os_retirada').select('os_id,pronto_em,retirado_em').in('os_id', idsI)]);
        for (const id of idsI) and[id] = { diagnostico: false, resultado: null, orcamentoAprovado: false, testes: 'nenhum', pronto: false, retirado: false };
        for (const x of (d.data ?? []) as any[]) { and[x.os_id].diagnostico = !!x.defeito_constatado || !!x.resultado; and[x.os_id].resultado = x.resultado; }
        for (const x of (oc.data ?? []) as any[]) and[x.os_id].orcamentoAprovado = ['aprovado', 'convertido'].includes(x.status);
        for (const x of (q.data ?? []) as any[]) and[x.os_id].testes = x.aprovado_em ? 'aprovado' : 'andamento';
        for (const x of (rt.data ?? []) as any[]) { and[x.os_id].pronto = !!x.pronto_em; and[x.os_id].retirado = !!x.retirado_em; }
      }
      return rows.map((r) => ({ ...r, andamento: and[r.id] ?? null, status_fin: sf[r.id] ?? null, total: pode('financeiro.ver') ? (tot[r.id] ?? 0) : null, pausa_total_seg: Number(r.pausa_total_seg ?? 0) })) as OsKanban[];
    },
  });
}
// "Não recebidas": saldo em aberto por O.S. (mesma fonte do financeiro: contas_receber + parcelas, sem criar lançamentos)
// e as O.S. finalizadas antigas (fora da janela de 30 dias da lista) que ainda têm saldo.
export function useNaoRecebidas() {
  const { empresa, pode } = useSessao() as any; const ok = !!empresa && pode('financeiro.ver');
  return useQuery({
    queryKey: ['os', 'nr', empresa?.id], enabled: ok,
    queryFn: async () => {
      const { data, error } = await supabase.from('contas_receber').select('os_id,valor_total,parcelas!inner(valor,pago,vencimento,status)').not('os_id', 'is', null).in('parcelas.status', ['aberta', 'parcial']).limit(500);
      if (error) throw error;
      const info = infoDeContas(((data ?? []) as any[]).map((c) => ({ ...c, parcelas: (c.parcelas ?? []).filter((p: any) => p.status !== 'cancelada') })));
      const ids = Object.keys(info); let extras: any[] = [];
      if (ids.length) { const { data: o } = await supabase.from('ordens_servico').select('id,numero,descricao,status,prioridade,modalidade,previsto_em,criado_em,tipo_id,tecnico_id,iniciado_em,encerrado_em,pausado_em,pausa_total_seg,horas_manual_seg,modo_horas,atualizado_em,tipo_negocio,forma_pagamento,venc_pagamento,clientes(nome),equipamentos(nome,marca,modelo,serie),tipos_atendimento(nome)').in('id', ids); extras = (o ?? []).map((r: any) => ({ ...r, andamento: null, status_fin: null, total: info[r.id]?.total ?? 0, pausa_total_seg: Number(r.pausa_total_seg ?? 0) })); }
      return { info, extras };
    },
  });
}
export function useMoverOs() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async ({ id, coluna }: { id: string; coluna: string }) => {
    const { data, error } = await supabase.rpc('os_mover', { p_os: id, p_coluna: coluna }); if (error) throw new Error('Não foi possível mover a O.S.');
    return data as { ok: boolean; erro?: string; finalizar?: boolean };
  }, onSettled: () => { void qc.invalidateQueries({ queryKey: ['os'] }); } });
}
export function usePreferencia<T>(chave: string, padrao: T) {
  const { session } = useSessao() as any; const qc = useQueryClient();
  const q = useQuery({ queryKey: ['pref', chave, session?.user?.id], enabled: !!session, staleTime: Infinity,
    queryFn: async () => { const { data } = await supabase.from('preferencias_usuario').select('valor').eq('chave', chave).maybeSingle(); return (data?.valor ?? null) as T | null; } });
  const salvar = async (valor: T) => { await qc.cancelQueries({ queryKey: ['pref', chave, session?.user?.id] }); qc.setQueryData(['pref', chave, session?.user?.id], valor); await supabase.from('preferencias_usuario').upsert({ user_id: session.user.id, chave, valor }, { onConflict: 'user_id,chave' }); };
  return [q.data ?? padrao, salvar, q.isLoading] as const;
}

// Cronômetros dos técnicos adicionais da O.S. (o responsável usa o cronômetro da própria O.S.).
export type TempoTec = { id: string; os_id: string; tecnico_id: string; iniciado_em: string; pausado_em: string | null; pausa_total_seg: number; encerrado_em: string | null; valor_hora: number | null; trabalhado_seg: number | null };
export function useTemposEquipe(osId: string) {
  return useQuery({ queryKey: ['os', 'tempos', osId], refetchInterval: 20_000, queryFn: async () => {
    const { data, error } = await supabase.from('os_tempos_tecnico').select('id,os_id,tecnico_id,iniciado_em,pausado_em,pausa_total_seg,encerrado_em,valor_hora,trabalhado_seg').eq('os_id', osId).order('iniciado_em');
    if (error) throw error; return (data ?? []) as TempoTec[];
  } });
}
