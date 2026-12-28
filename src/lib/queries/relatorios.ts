import { supabase } from '../supabase';
import { paraCsv } from '../csv';
import { ROTULO_STATUS } from '../os';

const dBR = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
// Relatórios exportáveis (CSV para Excel). Toda leitura passa pela RLS: cada usuário exporta só o que pode ver.
// categoriaId: filtra pela categoria principal da O.S. (cada O.S. tem uma só categoria, então o consolidado não conta nada em dobro).
export async function csvOrdens(ini: string, fim: string, categoriaId?: string | null): Promise<string> {
  let q = supabase.from('ordens_servico').select('numero,status,descricao,criado_em,finalizado_em,desconto,id,clientes(nome),categorias_equipamento(nome)').gte('criado_em', ini + 'T00:00:00-03:00').lte('criado_em', fim + 'T23:59:59-03:00').order('numero');
  if (categoriaId) q = q.eq('categoria_equipamento_id', categoriaId);
  const { data, error } = await q; if (error) throw new Error('Não foi possível gerar o relatório.');
  const ids = (data ?? []).map((o: any) => o.id); const tot = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 200) { const { data: t } = await supabase.from('os_totais').select('os_id,total').in('os_id', ids.slice(i, i + 200)); for (const x of t ?? []) tot.set(x.os_id, Number(x.total)); }
  return paraCsv(['O.S.', 'Cliente', 'Categoria', 'Situação', 'Descrição', 'Criada em', 'Finalizada em', 'Desconto', 'Total'], (data ?? []).map((o: any) => [o.numero, o.clientes?.nome, o.categorias_equipamento?.nome ?? '', (ROTULO_STATUS as any)?.[o.status] ?? o.status, o.descricao, dBR(o.criado_em), dBR(o.finalizado_em), Number(o.desconto ?? 0), tot.get(o.id) ?? 0]));
}
export async function csvRecebimentos(ini: string, fim: string): Promise<string> {
  const { data, error } = await supabase.from('pagamentos').select('valor,forma,pago_em,desconto,juros,estorno_de,parcelas(numero,contas_receber(descricao,clientes(nome)))').gte('pago_em', ini + 'T00:00:00-03:00').lte('pago_em', fim + 'T23:59:59-03:00').order('pago_em'); if (error) throw new Error('Não foi possível gerar o relatório.');
  return paraCsv(['Data', 'Cliente', 'Referente a', 'Forma', 'Valor', 'Desconto', 'Juros', 'Tipo'], (data ?? []).map((p: any) => [dBR(p.pago_em), p.parcelas?.contas_receber?.clientes?.nome, p.parcelas?.contas_receber?.descricao, p.forma, Number(p.valor) * (p.estorno_de ? -1 : 1), Number(p.desconto ?? 0), Number(p.juros ?? 0), p.estorno_de ? 'Estorno' : 'Recebimento']));
}
export async function csvClientes(): Promise<string> {
  const { data, error } = await supabase.from('clientes').select('nome,doc,whatsapp,telefone,email,criado_em').order('nome'); if (error) throw new Error('Não foi possível gerar o relatório.');
  return paraCsv(['Nome', 'CPF/CNPJ', 'WhatsApp', 'Telefone', 'E-mail', 'Cadastrado em'], (data ?? []).map((c: any) => [c.nome, c.doc, c.whatsapp, c.telefone, c.email, dBR(c.criado_em)]));
}
