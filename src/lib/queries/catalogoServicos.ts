import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { useSessao } from './sessao';
import { montaPlano } from '../sugestoes';
import type { TipoNegocio } from '../tiposNegocio';

export type TipoAt = { id: string; nome: string; ativo: boolean; ordem: number; segmentos: string[] };
export type CategoriaSv = { id: string; nome: string; ativo: boolean; ordem: number; segmentos: string[] };
export type ServicoCat = { id: string; categoria_id: string; nome: string; descricao: string | null; tipos_ids: string[]; unidade: 'servico' | 'hora'; valor_padrao: number; custo_estimado: number | null; garantia_dias: number; segmentos: string[]; ativo: boolean; ordem: number };

export function useEstruturaCatalogo() {
  const { empresa } = useSessao();
  return useQuery({
    queryKey: ['estrutura-cat', empresa?.id], enabled: !!empresa,
    queryFn: async () => {
      const [t, c, s] = await Promise.all([
        supabase.from('tipos_atendimento').select('id,nome,ativo,ordem,segmentos').order('ordem').order('nome'),
        supabase.from('categorias_servico').select('id,nome,ativo,ordem,segmentos').order('ordem').order('nome'),
        supabase.from('servicos_catalogo').select('*').order('ordem').order('nome'),
      ]);
      if (t.error || c.error || s.error) throw new Error('Falha ao carregar o catálogo.');
      return { tipos: t.data as TipoAt[], categorias: c.data as CategoriaSv[], servicos: s.data as ServicoCat[] };
    },
  });
}

// Cria os cadastros sugeridos do(s) segmento(s). Idempotente: nomes já existentes são preservados (nada é sobrescrito nem duplicado).
export async function provisionarCatalogo(empresaId: string, tipos: TipoNegocio[], categorias?: string[]) {
  const plano = montaPlano(tipos, categorias);
  const ex = await Promise.all([
    supabase.from('tipos_atendimento').select('id,nome,ordem').eq('empresa_id', empresaId),
    supabase.from('categorias_servico').select('id,nome,ordem').eq('empresa_id', empresaId),
  ]);
  if (ex[0].error || ex[1].error) throw new Error('Falha ao preparar os cadastros.');
  const tNomes = new Set(ex[0].data!.map((x) => x.nome.toLowerCase())); const cMap = new Map(ex[1].data!.map((x) => [x.nome.toLowerCase(), x.id]));
  const tNovos = plano.tipos.filter((x) => !tNomes.has(x.nome.toLowerCase())).map((x, i) => ({ empresa_id: empresaId, nome: x.nome, segmentos: x.segmentos, ordem: ex[0].data!.length + i }));
  if (tNovos.length) { const { error } = await supabase.from('tipos_atendimento').insert(tNovos); if (error) throw new Error('Falha ao criar os tipos de atendimento.'); }
  const cNovos = plano.categorias.filter((x) => !cMap.has(x.nome.toLowerCase())).map((x, i) => ({ empresa_id: empresaId, nome: x.nome, segmentos: x.segmentos, ordem: ex[1].data!.length + i }));
  if (cNovos.length) { const { data, error } = await supabase.from('categorias_servico').insert(cNovos).select('id,nome'); if (error) throw new Error('Falha ao criar as categorias.'); for (const x of data!) cMap.set(x.nome.toLowerCase(), x.id); }
  const exS = await supabase.from('servicos_catalogo').select('categoria_id,nome').eq('empresa_id', empresaId);
  const sKeys = new Set((exS.data ?? []).map((x) => x.categoria_id + '|' + x.nome.toLowerCase()));
  const sNovos = plano.servicos.map((x, i) => ({ empresa_id: empresaId, categoria_id: cMap.get(x.categoria.toLowerCase())!, nome: x.nome, unidade: x.unidade, garantia_dias: x.garantia, segmentos: x.segmentos, ordem: i }))
    .filter((x) => x.categoria_id && !sKeys.has(x.categoria_id + '|' + x.nome.toLowerCase()));
  if (sNovos.length) { const { error } = await supabase.from('servicos_catalogo').insert(sNovos); if (error) throw new Error('Falha ao criar os serviços sugeridos.'); }
  return { tipos: tNovos.length, categorias: cNovos.length, servicos: sNovos.length };
}

export function useProvisionar() {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({ mutationFn: (a: { tipos: TipoNegocio[]; categorias?: string[] }) => provisionarCatalogo(empresa!.id, a.tipos, a.categorias), onSuccess: () => { qc.invalidateQueries({ queryKey: ['estrutura-cat'] }); qc.invalidateQueries({ queryKey: ['cad'] }); qc.invalidateQueries({ queryKey: ['tipos-cat'] }); } });
}

export function useSalvarServicoCat() {
  const { empresa } = useSessao(); const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: Partial<ServicoCat> & { nome: string; categoria_id: string }) => {
      const { error } = await supabase.from('servicos_catalogo').upsert({ ...s, empresa_id: empresa!.id }, { onConflict: 'id' });
      if (error) throw new Error(error.code === '23505' ? 'Já existe um serviço com esse nome nessa categoria.' : error.message.includes('hora') ? 'Cobrança por hora não está disponível neste tipo de negócio.' : 'Não foi possível salvar o serviço.');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['estrutura-cat'] }),
  });
}
