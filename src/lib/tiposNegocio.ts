// Tipos de negócio (segmentação da plataforma): uma empresa pode ter mais de um; cada O.S. guarda o seu.
export type TipoNegocio = 'agro' | 'urbano' | 'interna';
export const TIPOS_NEGOCIO: { id: TipoNegocio; nome: string; descricao: string; icone: string }[] = [
  { id: 'agro', nome: 'Agronegócio', descricao: 'Atendimento em campo: tratores, colheitadeiras, pulverizadores, irrigação e implementos.', icone: 'leaf-outline' },
  { id: 'urbano', nome: 'Prestador de serviço urbano', descricao: 'Serviços na casa ou empresa do cliente: ar-condicionado, elétrica, hidráulica, manutenção.', icone: 'home-outline' },
  { id: 'interna', nome: 'Assistência técnica interna', descricao: 'O cliente leva o equipamento até a sua oficina ou loja: celulares, notebooks, eletrodomésticos.', icone: 'build-outline' },
];
export const rotuloTipo = (t?: string | null) => TIPOS_NEGOCIO.find((x) => x.id === t)?.nome ?? 'Prestador de serviço urbano';
export const tipoValido = (t: unknown): t is TipoNegocio => t === 'agro' || t === 'urbano' || t === 'interna';
// Assistência interna não usa cronômetro, horas, quilometragem nem "hora corrida".
export const usaHorasKm = (t?: string | null) => t !== 'interna';
export const permiteHoraCorrida = (t?: string | null) => t !== 'interna';
export const usaCamposAgro = (t?: string | null) => t === 'agro';
export function alternar(sel: TipoNegocio[], t: TipoNegocio): TipoNegocio[] { return sel.includes(t) ? sel.filter((x) => x !== t) : [...sel, t]; }
export function validaTipos(sel: unknown): string | null { return Array.isArray(sel) && sel.length >= 1 && sel.every(tipoValido) ? null : 'Escolha pelo menos um tipo de negócio.'; }
export function tiposDaEmpresa(e?: { tipos_negocio?: string[] | null } | null): TipoNegocio[] { const l = (e?.tipos_negocio ?? []).filter(tipoValido); return l.length ? l : ['urbano']; }
// Uma empresa só de assistência interna não vê hora corrida/valor fechado.
export const empresaUsaHoraCorrida = (tipos: TipoNegocio[]) => tipos.some(permiteHoraCorrida);

// Categoria principal ofertada por tipo de negócio da O.S.: agro = Agrícola; assistência interna = as demais (Celulares, Eletrodomésticos...).
export const categoriaVale = (nome: string, tipo?: string | null) => (tipo === 'agro' ? nome === 'Agrícola' : tipo === 'interna' ? nome !== 'Agrícola' : true);
