import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { uuid } from '../uuid';
import type { ContatoExtra } from '../schemas/contatos';
import type { ClienteData } from '../schemas/cliente';
import { useSessao } from './sessao';

export type Cliente = { id: string; nome: string; doc: string | null; telefone: string | null; contatos: ContatoExtra[]; whatsapp: string | null; email: string | null; contato: string | null; obs: string | null };

export function useClientes(busca: string) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['clientes', empresa?.id, busca], enabled: !!empresa,
    queryFn: async () => {
      let q = supabase.from('clientes').select('id,nome,doc,telefone,contatos,whatsapp,email,contato,obs').order('nome').limit(100);
      if (busca.trim()) q = q.ilike('nome', `%${busca.trim().replace(/[%_]/g, '')}%`);
      const { data, error } = await q; if (error) throw error; return data as Cliente[];
    },
  });
}

export async function buscarCliente(id: string) {
  const [c, eq, en, os, orc] = await Promise.all([
    supabase.from('clientes').select('*').eq('id', id).single(),
    supabase.from('equipamentos').select('*').eq('cliente_id', id).order('nome'),
    supabase.from('enderecos').select('*').eq('cliente_id', id),
    supabase.from('ordens_servico').select('id,numero,status,descricao,criado_em').eq('cliente_id', id).order('numero', { ascending: false }).limit(20),
    supabase.from('orcamentos').select('id,numero,status,criado_em').eq('cliente_id', id).order('numero', { ascending: false }).limit(20),
  ]);
  if (c.error) throw c.error;
  return { cliente: c.data as Cliente, equipamentos: eq.data ?? [], enderecos: en.data ?? [], os: os.data ?? [], orcamentos: orc.data ?? [] };
}
export function useCliente(id?: string) {
  return useQuery({ queryKey: ['cliente', id], enabled: !!id, queryFn: () => buscarCliente(id!) });
}

export type ResultadoSalvar = { ok: true; id: string } | { ok: false; duplicado?: Cliente; mensagem: string };

export function useSalvarCliente() {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ dados, id }: { dados: ClienteData; id?: string }): Promise<ResultadoSalvar> => {
      const novoId = id ?? uuid();
      const { error } = await supabase.from('clientes').upsert({ ...dados, id: novoId, empresa_id: empresa!.id }, { onConflict: 'id' });
      if (error) {
        if (error.code === '23505') {
          let q = supabase.from('clientes').select('id,nome,doc,telefone,contatos,whatsapp,email,contato,obs').neq('id', novoId);
          const filtros = [dados.doc ? `doc.eq.${dados.doc}` : null, dados.whatsapp ? `whatsapp.eq.${dados.whatsapp}` : null].filter(Boolean).join(',');
          const { data } = filtros ? await q.or(filtros).limit(1) : { data: null };
          return { ok: false, duplicado: (data?.[0] as Cliente) ?? undefined, mensagem: 'Já existe um cliente com este CPF/CNPJ ou WhatsApp.' };
        }
        return { ok: false, mensagem: 'Não foi possível salvar o cliente. Tente novamente.' };
      }
      return { ok: true, id: novoId };
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['clientes'] }); void qc.invalidateQueries({ queryKey: ['cliente'] }); },
  });
}

export function useSalvarEquipamento(clienteId: string) {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dados: Record<string, unknown> & { id?: string }) => {
      const { error } = await supabase.from('equipamentos').upsert({ ...dados, id: dados.id ?? uuid(), cliente_id: clienteId, empresa_id: empresa!.id }, { onConflict: 'id' });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cliente', clienteId] }),
  });
}

export function useSalvarEndereco(clienteId: string) {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dados: Record<string, unknown>) => {
      const { error } = await supabase.from('enderecos').insert({ ...dados, id: uuid(), cliente_id: clienteId, empresa_id: empresa!.id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cliente', clienteId] }),
  });
}

// Lista geral de equipamentos da empresa (com o cliente), para a tela Equipamentos.
export function useEquipamentos(busca: string) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['equipamentos-lista', empresa?.id, busca], enabled: !!empresa,
    queryFn: async () => {
      const b = busca.trim().replace(/[%,()]/g, ' ');
      let q = supabase.from('equipamentos').select('id,nome,marca,modelo,cliente_id,clientes(nome)').order('nome').limit(300);
      if (b) q = q.or(`nome.ilike.%${b}%,marca.ilike.%${b}%,modelo.ilike.%${b}%`);
      const { data, error } = await q; if (error) throw error; return (data ?? []) as any[];
    },
  });
}
