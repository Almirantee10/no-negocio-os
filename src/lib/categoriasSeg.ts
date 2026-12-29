// Categorias principais por segmento: a assistência interna (e o agro, que sempre as exibiu) usa as categorias 'interna';
// o prestador de serviço urbano usa as categorias 'urbano'. Cada empresa vê só as dos segmentos que atende.
import { tiposDaEmpresa } from './tiposNegocio';
export type SegCat = 'interna' | 'urbano';
export type CatSeg = { id?: string; nome?: string; segmento?: string | null; ativo?: boolean };
export const segDaCat = (c?: CatSeg | null): SegCat => (c?.segmento === 'urbano' ? 'urbano' : 'interna');
export function segmentosVisiveis(empresa?: { tipos_negocio?: string[] | null } | null): SegCat[] {
  const t = tiposDaEmpresa(empresa); const s: SegCat[] = [];
  if (t.includes('urbano')) s.push('urbano');
  if (t.includes('interna') || t.includes('agro') || !t.includes('urbano')) s.push('interna');
  return s;
}
export const catsVisiveis = <T extends CatSeg>(cats: T[], empresa?: { tipos_negocio?: string[] | null } | null): T[] => { const v = segmentosVisiveis(empresa); return cats.filter((c) => v.includes(segDaCat(c))); };
export const catsUrbanasAtivas = <T extends CatSeg>(cats: T[]): T[] => cats.filter((c) => segDaCat(c) === 'urbano' && c.ativo);
// A empresa usa categorias principais nos Cadastros/O.S. quando atende assistência interna ou serviços urbanos.
export const usaCategorias = (empresa?: { tipos_negocio?: string[] | null } | null) => { const t = tiposDaEmpresa(empresa); return t.includes('interna') || t.includes('urbano'); };
export const ICONES_CAT = ['flash-outline', 'snow-outline', 'construct-outline', 'water-outline', 'sunny-outline', 'videocam-outline', 'thermometer-outline', 'business-outline', 'home-outline', 'brush-outline', 'hammer-outline', 'build-outline', 'bulb-outline', 'leaf-outline', 'car-outline', 'cube-outline'] as const;
export const CORES_CAT = ['#D97706', '#0284C7', '#64748B', '#2563EB', '#CA8A04', '#E11D48', '#0891B2', '#7C3AED', '#16A34A', '#EA580C'] as const;

// Itens compatíveis com a categoria principal da O.S.: os vinculados a ela vêm primeiro; os sem categoria (legado/gerais) continuam disponíveis;
// os vinculados só a OUTRAS categorias não aparecem. Um cadastro com vários vínculos continua sendo um único registro.
export function filtrarPorCategoria<T extends { categorias_ids?: string[] }>(l: T[], categoriaId?: string | null): T[] {
  const ok = l.filter((p) => !(p.categorias_ids ?? []).length || (!!categoriaId && (p.categorias_ids ?? []).includes(categoriaId)));
  if (!categoriaId) return ok;
  return [...ok.filter((p) => (p.categorias_ids ?? []).includes(categoriaId)), ...ok.filter((p) => !(p.categorias_ids ?? []).includes(categoriaId))];
}

// Empresa só do agro: usa os mesmos cadastros em abas (equipamentos, marcas, atendimentos, serviços) da categoria Agrícola, sem escolher categoria.
export const modoAgro = (empresa?: { tipos_negocio?: string[] | null } | null) => { const t = tiposDaEmpresa(empresa); return t.includes('agro') && !t.includes('urbano') && !t.includes('interna'); };
