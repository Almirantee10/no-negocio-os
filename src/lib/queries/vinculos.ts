import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';

// Vínculos por tipo de equipamento guardados em colunas-lista (uma linha pode servir a vários equipamentos, sem duplicar).
export type TabVinc = 'marcas_equipamento' | 'tipos_atendimento' | 'servicos_catalogo';
const CFG: Record<TabVinc, { col: 'tipos_ids' | 'tipos_equipamento_ids'; sel: string }> = {
  marcas_equipamento: { col: 'tipos_ids', sel: 'id,nome,ativo,ordem,categoria_id,tipos_ids' },
  tipos_atendimento: { col: 'tipos_equipamento_ids', sel: 'id,nome,ativo,ordem,categorias_ids,tipos_equipamento_ids,segmentos' },
  servicos_catalogo: { col: 'tipos_equipamento_ids', sel: 'id,nome,ativo,ordem,categorias_ids,tipos_equipamento_ids,tipos_ids,valor_padrao,unidade,garantia_dias,descricao,segmentos' },
};
export type LinhaVinc = { id: string; nome: string; ativo: boolean; ordem: number; categoria_id?: string | null; categorias_ids?: string[]; tipos_ids?: string[]; tipos_equipamento_ids?: string[]; segmentos?: string[] | null; valor_padrao?: number; unidade?: string; garantia_dias?: number; descricao?: string | null };
export const colDe = (t: TabVinc) => CFG[t].col;
export function useVincTab(tabela: TabVinc) {
  const { empresa } = useSessao();
  return useQuery({ queryKey: ['cad-vinc', tabela, empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from(tabela).select(CFG[tabela].sel).order('ordem').order('nome'); if (error) throw error; return (data ?? []) as unknown as LinhaVinc[]; } });
}
// Acrescenta ou retira um tipo de equipamento da lista de vínculos de vários registros.
export function useAlterarVinculo(tabela: TabVinc) {
  const qc = useQueryClient(); const col = CFG[tabela].col;
  return useMutation({
    mutationFn: async (v: { tipoId: string; linhas: LinhaVinc[]; add: boolean }) => {
      for (const l of v.linhas) {
        const atual = ((l as any)[col] ?? []) as string[]; const novo = v.add ? (atual.includes(v.tipoId) ? atual : [...atual, v.tipoId]) : atual.filter((x) => x !== v.tipoId);
        const { error } = await supabase.from(tabela).update({ [col]: novo }).eq('id', l.id); if (error) throw new Error('Não foi possível alterar o vínculo. Verifique sua permissão.');
      }
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['cad-vinc'] }); void qc.invalidateQueries({ queryKey: ['cad'] }); void qc.invalidateQueries({ queryKey: ['tipos-cat'] }); void qc.invalidateQueries({ queryKey: ['estrutura-cat'] }); },
  });
}

// Reordena os registros vinculados de um equipamento (troca a posição de um item com a do vizinho, sem tocar nos outros).
export function useMoverVinculo(tabela: TabVinc) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { lista: LinhaVinc[]; id: string; dir: -1 | 1 }) => {
      const i = v.lista.findIndex((x) => x.id === v.id); const j = i + v.dir; if (i < 0 || j < 0 || j >= v.lista.length) return;
      const nova = [...v.lista]; [nova[i], nova[j]] = [nova[j], nova[i]];
      const ords = v.lista.map((x) => x.ordem); const distintas = new Set(ords).size === ords.length;
      const valores = distintas ? ords : ords.map((_, k) => Math.min(...ords) + k);
      for (let k = 0; k < nova.length; k++) { if (nova[k].ordem === valores[k]) continue; const { error } = await supabase.from(tabela).update({ ordem: valores[k] }).eq('id', nova[k].id); if (error) throw new Error('Não foi possível reordenar. Verifique sua permissão.'); }
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['cad-vinc'] }); void qc.invalidateQueries({ queryKey: ['cad'] }); void qc.invalidateQueries({ queryKey: ['tipos-cat'] }); },
  });
}
