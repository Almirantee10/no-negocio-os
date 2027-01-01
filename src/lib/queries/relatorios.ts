import { supabase } from '../supabase';
import { paraCsv } from '../csv';
import { ROTULO_STATUS } from '../os';

const dBR = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');
// Relatórios exportáveis (CSV para Excel). Toda leitura passa pela RLS: cada usuário exporta só o que pode ver.
// categoriaId: filtra pela categoria principal da O.S. (cada O.S. tem uma só categoria, então o consolidado não conta nada em dobro).
export type FiltroOs = { situacao?: 'andamento' | 'concluida' | 'cancelada' | null; tipoId?: string | null; marca?: string | null };
export async function csvOrdens(ini: string, fim: string, categoriaId?: string | null, oficina = false, f: FiltroOs = {}): Promise<string> {
  let q = supabase.from('ordens_servico').select('numero,status,descricao,criado_em,finalizado_em,desconto,id,equip_marca,equip_modelo,clientes(nome),categorias_equipamento(nome),equipamentos(nome),tipos_atendimento(nome)').gte('criado_em', ini + 'T00:00:00-03:00').lte('criado_em', fim + 'T23:59:59-03:00').order('numero');
  if (categoriaId) q = q.eq('categoria_equipamento_id', categoriaId);
  if (f.situacao === 'andamento') q = q.not('status', 'in', '(concluida,cancelada)'); else if (f.situacao) q = q.eq('status', f.situacao);
  if (f.tipoId) q = q.eq('tipo_id', f.tipoId); if (f.marca) q = q.eq('equip_marca', f.marca);
  const { data, error } = await q; if (error) throw new Error('Não foi possível gerar o relatório.');
  const ids = (data ?? []).map((o: any) => o.id); const tot = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 200) { const { data: t } = await supabase.from('os_totais').select('os_id,total').in('os_id', ids.slice(i, i + 200)); for (const x of t ?? []) tot.set(x.os_id, Number(x.total)); }
  const eq = (o: any) => [o.equip_marca, o.equip_modelo].filter(Boolean).join(' ') || o.equipamentos?.nome || '';
  return paraCsv(['O.S.', 'Cliente', 'Categoria', oficina ? 'Equipamento' : 'Equipamento / local', 'Tipo de atendimento', 'Situação', 'Descrição', oficina ? 'Recebida em' : 'Criada em', oficina ? 'Entregue em' : 'Finalizada em', 'Desconto', 'Total'],
    (data ?? []).map((o: any) => [o.numero, o.clientes?.nome, o.categorias_equipamento?.nome ?? '', eq(o), o.tipos_atendimento?.nome ?? '', (ROTULO_STATUS as any)?.[o.status] ?? o.status, o.descricao, dBR(o.criado_em), dBR(o.finalizado_em), Number(o.desconto ?? 0), tot.get(o.id) ?? 0]));
}
/** Orçamentos do período e sua situação (aprovação, valor). */
export async function csvOrcamentos(ini: string, fim: string, situacao?: string | null): Promise<string> {
  let qo = supabase.from('orcamentos').select('id,numero,status,criado_em,aprovado_em,motivo_recusa,clientes(nome)').gte('criado_em', ini + 'T00:00:00-03:00').lte('criado_em', fim + 'T23:59:59-03:00').order('numero'); if (situacao) qo = qo.eq('status', situacao);
  const { data, error } = await qo; if (error) throw new Error('Não foi possível gerar o relatório.');
  const ids = (data ?? []).map((o: any) => o.id); const tot = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 200) { const { data: t } = await supabase.from('orcamentos_totais').select('orcamento_id,total').in('orcamento_id', ids.slice(i, i + 200)); for (const x of t ?? []) tot.set(x.orcamento_id, Number(x.total)); }
  const ST: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Aguardando aprovação', aprovado: 'Aprovado', recusado: 'Recusado' };
  return paraCsv(['Orçamento', 'Cliente', 'Situação', 'Criado em', 'Aprovado em', 'Motivo da recusa', 'Total'], (data ?? []).map((o: any) => [o.numero, o.clientes?.nome, ST[o.status] ?? o.status, dBR(o.criado_em), dBR(o.aprovado_em), o.motivo_recusa ?? '', tot.get(o.id) ?? 0]));
}
/** Serviços executados e peças utilizadas nas O.S. criadas no período (uma linha por lançamento). */
export async function csvServicosPecas(ini: string, fim: string, categoriaId?: string | null, oficina = false): Promise<string> {
  let q = supabase.from('ordens_servico').select('id,numero,status,finalizado_em,clientes(nome),os_itens(tipo,descricao,qtd,valor_unit)').gte('criado_em', ini + 'T00:00:00-03:00').lte('criado_em', fim + 'T23:59:59-03:00').order('numero');
  if (categoriaId) q = q.eq('categoria_equipamento_id', categoriaId);
  const { data, error } = await q; if (error) throw new Error('Não foi possível gerar o relatório.');
  const rot: Record<string, string> = { servico: 'Serviço', peca: 'Peça', deslocamento: 'Deslocamento', despesa: 'Despesa' };
  const linhas: (string | number | null)[][] = [];
  for (const o of (data ?? []) as any[]) for (const i of o.os_itens ?? []) { if (oficina && i.tipo === 'deslocamento') continue; linhas.push([o.numero, o.clientes?.nome, rot[i.tipo] ?? i.tipo, i.descricao, Number(i.qtd), Number(i.valor_unit), Math.round(Number(i.qtd) * Number(i.valor_unit) * 100) / 100]); }
  return paraCsv(['O.S.', 'Cliente', 'Tipo', 'Descrição', 'Quantidade', 'Valor unitário', 'Total'], linhas);
}
export async function csvRecebimentos(ini: string, fim: string): Promise<string> {
  const { data, error } = await supabase.from('pagamentos').select('valor,forma,pago_em,desconto,juros,estorno_de,parcelas(numero,contas_receber(descricao,clientes(nome)))').gte('pago_em', ini + 'T00:00:00-03:00').lte('pago_em', fim + 'T23:59:59-03:00').order('pago_em'); if (error) throw new Error('Não foi possível gerar o relatório.');
  return paraCsv(['Data', 'Cliente', 'Referente a', 'Forma', 'Valor', 'Desconto', 'Juros', 'Tipo'], (data ?? []).map((p: any) => [dBR(p.pago_em), p.parcelas?.contas_receber?.clientes?.nome, p.parcelas?.contas_receber?.descricao, p.forma, Number(p.valor) * (p.estorno_de ? -1 : 1), Number(p.desconto ?? 0), Number(p.juros ?? 0), p.estorno_de ? 'Estorno' : 'Recebimento']));
}
export async function csvClientes(): Promise<string> {
  const { data, error } = await supabase.from('clientes').select('nome,doc,whatsapp,telefone,email,criado_em').order('nome'); if (error) throw new Error('Não foi possível gerar o relatório.');
  return paraCsv(['Nome', 'CPF/CNPJ', 'WhatsApp', 'Telefone', 'E-mail', 'Cadastrado em'], (data ?? []).map((c: any) => [c.nome, c.doc, c.whatsapp, c.telefone, c.email, dBR(c.criado_em)]));
}
