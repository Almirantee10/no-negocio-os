// A categoria principal definida na abertura da O.S. (vinda do equipamento do cliente) fica travada dentro da O.S.
// Vale só para O.S. criadas a partir desta data; as anteriores continuam como estavam.
export const CATEGORIA_TRAVADA_DESDE = '2026-12-28T15:00:00Z';
export const categoriaTravada = (criadoEm?: string | null, desde = CATEGORIA_TRAVADA_DESDE) => !!criadoEm && new Date(criadoEm).getTime() >= new Date(desde).getTime();
