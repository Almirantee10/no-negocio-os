import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { uuid } from '../uuid';
import { useSessao } from './sessao';
import type { ProdutoImport } from '../catalogo';
export { filtrarPorCategoria } from '../categoriasSeg';

export type Produto = { id: string; codigo: string | null; descricao: string; tipo: 'produto' | 'servico'; categoria: string | null; unidade: string; custo: number; venda: number; fornecedor: string | null; estoque_atual: number; estoque_minimo: number; categorias_ids?: string[] };

export function useCatalogo(busca: string) {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['catalogo', empresa?.id, busca], enabled: !!empresa,
    queryFn: async () => {
      let q = supabase.from('produtos').select('*').eq('ativo', true).order('descricao').limit(200);
      const b = busca.trim().replace(/[%_,()]/g, '');
      if (b) q = q.or(`descricao.ilike.%${b}%,codigo.ilike.%${b}%`);
      const { data, error } = await q; if (error) throw error; return data as Produto[];
    },
  });
}

export function useSalvarProduto() {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: Partial<Produto> & { descricao: string }) => {
      const { error } = await supabase.from('produtos').upsert({ ...p, id: p.id ?? uuid(), empresa_id: empresa!.id }, { onConflict: 'id' });
      if (error) throw new Error(error.code === '23505' ? 'Já existe um item com este código.' : 'Não foi possível salvar o item.');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['catalogo'] }),
  });
}

export function useImportarProdutos() {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itens: ProdutoImport[]) => {
      const comCodigo = itens.filter((i) => i.codigo).map((i) => ({ ...i, empresa_id: empresa!.id }));
      const semCodigo = itens.filter((i) => !i.codigo).map((i) => ({ ...i, id: uuid(), empresa_id: empresa!.id }));
      if (comCodigo.length) { const { error } = await supabase.from('produtos').upsert(comCodigo, { onConflict: 'empresa_id,codigo' }); if (error) throw new Error('Falha ao importar itens com código.'); }
      if (semCodigo.length) { const { error } = await supabase.from('produtos').insert(semCodigo); if (error) throw new Error('Falha ao importar itens sem código.'); }
      return itens.length;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['catalogo'] }),
  });
}
