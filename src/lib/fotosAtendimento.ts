// Organização das fotos da O.S.: fotos do deslocamento (KM) e fotos do serviço ficam em grupos independentes.
// As fotos do serviço têm apenas a categoria "Fotos do serviço", classificadas em Antes / Durante / Depois.
export type Momento = 'antes' | 'outro' | 'depois';
export const MOMENTOS: { id: Momento; rotulo: string }[] = [{ id: 'antes', rotulo: 'Antes' }, { id: 'outro', rotulo: 'Durante' }, { id: 'depois', rotulo: 'Depois' }];
export const rotuloMomento = (m?: string | null) => MOMENTOS.find((x) => x.id === m)?.rotulo ?? 'Antes';
export const proximoMomento = (m: string): Momento => (m === 'antes' ? 'outro' : m === 'outro' ? 'depois' : 'antes');
// Cores suaves (fundo e texto) para cada momento; funcionam nos temas claro e escuro.
export const COR_MOMENTO: Record<string, { fundo: string; texto: string }> = {
  antes: { fundo: '#F59E0B33', texto: '#D97706' }, outro: { fundo: '#3B82F633', texto: '#2563EB' }, depois: { fundo: '#16A34A33', texto: '#16A34A' },
};

type Midia = { id: string; fase: string; tipo: string; criado_em?: string; origem?: string };
const ORDEM: Record<string, number> = { antes: 0, outro: 1, depois: 2 };
// Fotos do serviço = fotos da O.S. (sem as do odômetro, que ficam só no deslocamento), em ordem Antes → Durante → Depois e por data.
export function fotosDoServico<T extends Midia>(midias: T[]): T[] {
  return midias.filter((m) => m.tipo === 'foto' && !m.origem)
    .sort((a, b) => (ORDEM[a.fase] ?? 0) - (ORDEM[b.fase] ?? 0) || new Date(a.criado_em ?? 0).getTime() - new Date(b.criado_em ?? 0).getTime());
}
export const porMomento = <T extends { fase: string }>(fotos: T[], m: Momento): T[] => fotos.filter((f) => (ORDEM[f.fase] === undefined ? 'antes' : f.fase) === m);

// Quantas fotos ainda cabem: limite do plano - já salvas - selecionadas e ainda não salvas.
export const restantes = (uso: { usadas: number; limite: number } | null | undefined, pendentes: number) => (uso ? Math.max(0, uso.limite - uso.usadas - pendentes) : 99);
export const textoUso = (uso: { usadas: number; limite: number } | null | undefined, pendentes: number) => (uso ? `${uso.usadas + pendentes} de ${uso.limite} fotos utilizadas` : '');

type Desl = { id: string; veiculo?: string | null; km_ini: number | null; km_fim: number | null; km_total: number; criado_em: string; foto_ini_path?: string | null; foto_ini_em?: string | null; foto_fim_path?: string | null; foto_fim_em?: string | null };
export type LadoKm = { rotulo: 'KM inicial' | 'KM final'; km: number | null; path: string | null; em: string | null; estado: 'registrada' | 'sem_foto' | 'pendente' };
// Só aparece deslocamento com algum KM apontado. Apontamento manual sem foto não é pendência: mostra "sem foto".
export function cartoesKm(desl: Desl[]): { id: string; titulo: string; ini: LadoKm; fim: LadoKm; total: number }[] {
  const lado = (rotulo: LadoKm['rotulo'], km: number | null, path?: string | null, em?: string | null, criado?: string): LadoKm =>
    ({ rotulo, km, path: path ?? null, em: path ? (em ?? criado ?? null) : null, estado: path ? 'registrada' : km != null ? 'sem_foto' : 'pendente' });
  return desl.filter((d) => d.km_ini != null || d.km_fim != null || d.foto_ini_path || d.foto_fim_path)
    .map((d, i, a) => ({ id: d.id, titulo: a.length > 1 ? `Deslocamento ${i + 1}${d.veiculo ? ` · ${d.veiculo}` : ''}` : '', ini: lado('KM inicial', d.km_ini, d.foto_ini_path, d.foto_ini_em, d.criado_em), fim: lado('KM final', d.km_fim, d.foto_fim_path, d.foto_fim_em, d.criado_em), total: Number(d.km_total) || 0 }));
}
export const totalKm = (c: { total: number }[]) => Math.round(c.reduce((a, x) => a + x.total, 0) * 10) / 10;
