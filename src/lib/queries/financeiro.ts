import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

export type ParcelaAberta = { id: string; numero: number; valor: number; pago: number; vencimento: string; status: string; contas_receber: { os_id: string | null; descricao: string | null; clientes: { nome: string } | null; ordens_servico: { numero: number } | null } | null };
export type Despesa = { id: string; fornecedor: string | null; categoria: string | null; descricao: string; valor: number; vencimento: string; status: string; pago_em: string | null };

export const vencida = (venc: string, status: string) => status !== 'paga' && status !== 'cancelada' && venc < new Date().toISOString().slice(0, 10);

export function useReceber() {
  const { empresa, pode } = useSessao();
  return useQuery({
    queryKey: ['fin-receber', empresa?.id], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => {
      const { data, error } = await supabase.from('parcelas').select('id,numero,valor,pago,vencimento,status,contas_receber(os_id,descricao,clientes(nome),ordens_servico(numero))').in('status', ['aberta', 'parcial']).order('vencimento').limit(200);
      if (error) throw error; return (data ?? []).map((p: any) => ({ ...p, valor: Number(p.valor), pago: Number(p.pago) })) as ParcelaAberta[];
    },
  });
}
export function usePagar() {
  const { empresa, pode } = useSessao();
  return useQuery({
    queryKey: ['fin-pagar', empresa?.id], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => {
      const { data, error } = await supabase.from('contas_pagar').select('*').neq('status', 'cancelada').order('vencimento', { ascending: false }).limit(200);
      if (error) throw error; return (data ?? []).map((d: any) => ({ ...d, valor: Number(d.valor) })) as Despesa[];
    },
  });
}
export function useResumo(ini: string, fim: string) {
  const { empresa, pode } = useSessao();
  return useQuery({
    queryKey: ['fin-resumo', empresa?.id, ini, fim], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => { const { data, error } = await supabase.rpc('fin_resumo', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim }); if (error) throw error; return data as Record<string, number>; },
  });
}
export function useFinMutations() {
  const qc = useQueryClient(); const { empresa } = useSessao();
  const inval = () => { for (const k of ['fin-receber', 'fin-pagar', 'fin-resumo', 'os']) void qc.invalidateQueries({ queryKey: [k] }); };
  return {
    receber: useMutation({ mutationFn: async (v: { parcela: string; valor: number; forma: string }) => {
      const { error } = await supabase.rpc('registrar_pagamento', { p_parcela: v.parcela, p_valor: v.valor, p_forma: v.forma });
      if (error) throw new Error(error.message.includes('maior que o saldo') ? 'Valor maior que o saldo da parcela.' : 'Não foi possível registrar o recebimento.');
    }, onSuccess: inval }),
    criarDespesa: useMutation({ mutationFn: async (v: { parcelas: { descricao: string; valor: number; vencimento: string }[]; fornecedor?: string; categoria?: string }) => {
      const { error } = await supabase.from('contas_pagar').insert(v.parcelas.map((x) => ({ empresa_id: empresa!.id, descricao: x.descricao, valor: x.valor, vencimento: x.vencimento, fornecedor: v.fornecedor || null, categoria: v.categoria || null })));
      if (error) throw new Error('Não foi possível salvar a despesa.');
    }, onSuccess: inval }),
    pagarDespesa: useMutation({ mutationFn: async (id: string) => {
      const { error } = await supabase.from('contas_pagar').update({ status: 'paga', pago_em: new Date().toISOString() }).eq('id', id).eq('status', 'aberta');
      if (error) throw new Error('Não foi possível dar baixa na despesa.');
    }, onSuccess: inval }),
  };
}

// ---- Painel financeiro (RPCs fin_painel / fin_os_lista / fin_metas) ----
export type Par = { qtd: number; valor: number };
export type Painel = {
  usa_despesas: boolean; faturamento_bruto: number; descontos: number; faturamento_liquido: number; recebido: number; a_receber: number; vencido: number; a_vencer: number; parcialmente_recebido: number;
  despesas: number | null; custo_pecas_materiais: number; custo_mao_obra: number | null; lucro_estimado: number; margem: number | null; ticket_medio: number; os_concluidas: number; inadimplencia: number; saldo_fluxo: number;
  anterior: { liquido: number; recebido: number };
  os: Record<'abertas' | 'em_atendimento' | 'finalizadas' | 'recebidas' | 'nao_recebidas' | 'parciais' | 'vencidas' | 'canceladas', Par>;
  aging: Record<'ate_7' | 'de_8_15' | 'de_16_30' | 'de_31_60' | 'acima_60', number>;
  formas: { forma: string; valor: number }[]; clientes: { cliente: string; valor: number; qtd: number }[];
  mensal: { mes: string; bruto: number; descontos: number; liquido: number; recebido: number; despesas: number | null }[]; despesas_categoria: { categoria: string; valor: number }[] | null;
};
export type OsFin = { os_id: string; numero: number; cliente: string; status: string; valor: number; pago: number; saldo: number; status_fin: string; finalizado_em: string | null };
export type Meta = { tipo: string; meta: number; realizado: number; percentual: number | null; restante: number; dias_restantes: number; projecao: number; por_dia_necessario: number | null };

export function useFinPainel(ini: string, fim: string) {
  const { empresa, pode } = useSessao();
  return useQuery({ queryKey: ['fin-painel', empresa?.id, ini, fim], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => { const { data, error } = await supabase.rpc('fin_painel', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim }); if (error) throw error; return data as Painel; } });
}
export function useFinOsLista(ini: string, fim: string, grupo: string | null) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['fin-os-lista', empresa?.id, ini, fim, grupo], enabled: !!empresa && !!grupo,
    queryFn: async () => { const { data, error } = await supabase.rpc('fin_os_lista', { p_empresa: empresa!.id, p_ini: ini, p_fim: fim, p_grupo: grupo }); if (error) throw error; return (data ?? []).map((r: any) => ({ ...r, valor: Number(r.valor), pago: Number(r.pago ?? 0), saldo: Number(r.saldo ?? 0) })) as OsFin[]; } });
}
export function useMetas() {
  const { empresa, pode } = useSessao();
  return useQuery({ queryKey: ['fin-metas', empresa?.id], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => { const { data, error } = await supabase.rpc('fin_metas', { p_empresa: empresa!.id }); if (error) throw error; return (data ?? []) as Meta[]; } });
}
export function useSalvarMeta() {
  const qc = useQueryClient(); const { empresa } = useSessao();
  return useMutation({ mutationFn: async (v: { tipo: string; valor: number | null }) => {
    if (v.valor === null) { const { error } = await supabase.from('metas_financeiras').delete().eq('empresa_id', empresa!.id).eq('tipo', v.tipo); if (error) throw new Error('Não foi possível remover a meta.'); return; }
    const { error } = await supabase.from('metas_financeiras').upsert({ empresa_id: empresa!.id, tipo: v.tipo, valor: v.valor, atualizado_em: new Date().toISOString() }, { onConflict: 'empresa_id,tipo' });
    if (error) throw new Error('Não foi possível salvar a meta.');
  }, onSuccess: () => { void qc.invalidateQueries({ queryKey: ['fin-metas'] }); } });
}
export { PERIODOS, intervalo, variacao } from '../periodos';

// ---- Recebimento completo, estorno, parcelamento e contas bancárias ----
import { uuid as novoId } from '../uuid';
export type ContaBancaria = { id: string; nome: string; saldo_inicial: number; ativa: boolean };
export const FORMAS_PAGAMENTO: [string, string][] = [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['credito', 'Cartão de crédito'], ['debito', 'Cartão de débito'], ['boleto', 'Boleto'], ['transferencia', 'Transferência bancária'], ['outros', 'Outros']];
export function useContasBancarias() {
  const { empresa, pode } = useSessao();
  return useQuery({ queryKey: ['contas-bancarias', empresa?.id], enabled: !!empresa && pode('financeiro.ver'),
    queryFn: async () => { const { data, error } = await supabase.from('contas_bancarias').select('id,nome,saldo_inicial,ativa').order('nome'); if (error) throw error; return (data ?? []).map((c: any) => ({ ...c, saldo_inicial: Number(c.saldo_inicial) })) as ContaBancaria[]; } });
}
const msgErro = (m: string, padrao: string) => {
  if (m.includes('maior que o saldo')) return 'O valor (somado ao desconto, sem os juros) é maior que o saldo da parcela.';
  if (m.includes('juros maior')) return 'Os juros não podem ser maiores que o valor recebido.';
  if (m.includes('futuro')) return 'A data do recebimento não pode ser no futuro.';
  for (const k of ['Informe o motivo', 'Só parcelas', 'Informe de 2', 'já foi estornado', 'não pode ser estornado', 'Parcela sem saldo']) if (m.includes(k)) return m.replace(/^.*?(Informe|Só|Este|um estorno|Parcela)/, '$1');
  return padrao;
};
export function useRecebimentoMut() {
  const qc = useQueryClient(); const { empresa } = useSessao();
  const inval = () => { for (const k of ['fin-receber', 'fin-resumo', 'fin-painel', 'fin-os-lista', 'fin-metas', 'os', 'contas-bancarias']) void qc.invalidateQueries({ queryKey: [k] }); };
  return {
    receber: useMutation({ mutationFn: async (v: { parcela: string; valor: number; forma: string; data?: string; desconto?: number; juros?: number; conta?: string | null; obs?: string; comprovanteUri?: string | null }) => {
      let comp: string | null = null;
      if (v.comprovanteUri) {
        const buf = await (await fetch(v.comprovanteUri)).arrayBuffer(); const ext = /\.(png|jpe?g|webp|pdf)(\?|$)/i.exec(v.comprovanteUri)?.[1]?.toLowerCase() ?? 'jpg';
        comp = `${empresa!.id}/comprovantes/${novoId()}.${ext}`; const up = await supabase.storage.from('midias').upload(comp, buf, { contentType: ext === 'pdf' ? 'application/pdf' : `image/${ext === 'jpg' ? 'jpeg' : ext}` });
        if (up.error) throw new Error('Falha ao enviar o comprovante.');
      }
      const { error } = await supabase.rpc('registrar_recebimento', { p_parcela: v.parcela, p_valor: v.valor, p_forma: v.forma, p_pago_em: v.data ? new Date(`${v.data}T12:00:00`).toISOString() : new Date().toISOString(), p_desconto: v.desconto ?? 0, p_juros: v.juros ?? 0, p_conta: v.conta ?? null, p_obs: v.obs ?? null, p_comprovante: comp });
      if (error) throw new Error(msgErro(error.message, 'Não foi possível registrar o recebimento.'));
    }, onSuccess: inval }),
    estornar: useMutation({ mutationFn: async (v: { id: string; motivo: string }) => { const { error } = await supabase.rpc('estornar_pagamento', { p_pagamento: v.id, p_motivo: v.motivo }); if (error) throw new Error(msgErro(error.message, 'Não foi possível estornar.')); }, onSuccess: inval }),
    vencimento: useMutation({ mutationFn: async (v: { id: string; novo: string; motivo: string }) => { const { error } = await supabase.rpc('parcela_alterar_vencimento', { p_parcela: v.id, p_novo: v.novo, p_motivo: v.motivo }); if (error) throw new Error(msgErro(error.message, 'Não foi possível alterar o vencimento.')); }, onSuccess: inval }),
    parcelar: useMutation({ mutationFn: async (v: { id: string; n: number; primeiro: string }) => { const { error } = await supabase.rpc('parcela_parcelar', { p_parcela: v.id, p_n: v.n, p_primeiro: v.primeiro }); if (error) throw new Error(msgErro(error.message, 'Não foi possível parcelar.')); }, onSuccess: inval }),
    criarConta: useMutation({ mutationFn: async (v: { nome: string; saldo: number }) => { const { error } = await supabase.from('contas_bancarias').insert({ empresa_id: empresa!.id, nome: v.nome.trim(), saldo_inicial: v.saldo }); if (error) throw new Error(error.code === '23505' ? 'Já existe uma conta com este nome.' : 'Não foi possível salvar a conta.'); }, onSuccess: inval }),
  };
}
