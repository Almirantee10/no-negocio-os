// Categorias principais que o cliente escolhe no cadastro: só elas nascem ativas (as outras ficam desativadas, nada é apagado).
export const CATEGORIAS_PRINCIPAIS = ['Agrícola', 'Celulares', 'Eletrodomésticos'] as const;
export type CategoriaPrincipal = (typeof CATEGORIAS_PRINCIPAIS)[number];
// Exige escolha quando a empresa atende agronegócio ou assistência técnica (as únicas que usam essas categorias).
export const exigeCategoriaPrincipal = (tipos: string[]) => tipos.includes('agro') || tipos.includes('interna');
export const sugerirCategoriasIniciais = (tipos: string[]): CategoriaPrincipal[] => (tipos.includes('agro') ? ['Agrícola'] : []);
export function validaCategoriasPrincipais(tipos: string[], escolhidas: string[]): string | null {
  if (!exigeCategoriaPrincipal(tipos)) return null;
  return escolhidas.some((c) => (CATEGORIAS_PRINCIPAIS as readonly string[]).includes(c)) ? null : 'Escolha pelo menos uma categoria principal.';
}
export const filtrarCategoriasPrincipais = (escolhidas: string[]): CategoriaPrincipal[] => CATEGORIAS_PRINCIPAIS.filter((c) => escolhidas.includes(c));
