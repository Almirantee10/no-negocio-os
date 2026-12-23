// Escolhas do equipamento feitas na abertura da O.S. (assistência interna); o recebimento as aplica uma única vez.
export type PreRec = { osId: string; cat: string | null; tipo: string; marca: string | null; modelo: string | null; acessorios: { id: string; nome: string; qtd: number }[] };
let atual: PreRec | null = null;
export const guardarPreRec = (p: PreRec) => { atual = p; };
export const consumirPreRec = (osId: string): PreRec | null => { if (atual && atual.osId === osId) { const p = atual; atual = null; return p; } return null; };
