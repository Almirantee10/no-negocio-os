// Parâmetros de movimento (puros, testáveis): curtos (< 300 ms) e com atraso escalonado limitado.
export const DURACAO = { rapida: 160, normal: 220 } as const;
export const ATRASO_STAGGER = 40; export const MAX_STAGGER = 8;
export const atrasoDe = (indice: number) => Math.min(Math.max(indice, 0), MAX_STAGGER) * ATRASO_STAGGER;
