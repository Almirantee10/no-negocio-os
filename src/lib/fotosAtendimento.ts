// Organização das fotos da O.S.: fotos do deslocamento (KM) e fotos do atendimento ficam em grupos independentes.
// A finalidade da foto (diagnóstico / serviço realizado) é diferente do momento (antes / durante / depois).
export type Finalidade = 'diagnostico' | 'servico';
export type Momento = 'antes' | 'outro' | 'depois';
export const FINALIDADES: { id: Finalidade; rotulo: string }[] = [{ id: 'diagnostico', rotulo: 'Diagnóstico' }, { id: 'servico', rotulo: 'Serviço realizado' }];
export const MOMENTOS: { id: Momento; rotulo: string }[] = [{ id: 'antes', rotulo: 'Antes' }, { id: 'outro', rotulo: 'Durante' }, { id: 'depois', rotulo: 'Depois' }];
export const rotuloFinalidade = (f?: string | null) => FINALIDADES.find((x) => x.id === f)?.rotulo ?? null;
export const rotuloMomento = (m?: string | null) => MOMENTOS.find((x) => x.id === m)?.rotulo ?? 'Antes';
// Cores suaves (fundo e texto) para cada momento; funcionam nos temas claro e escuro.
export const COR_MOMENTO: Record<string, { fundo: string; texto: string }> = {
  antes: { fundo: '#F59E0B26', texto: '#B45309' }, outro: { fundo: '#3B82F626', texto: '#1D4ED8' }, depois: { fundo: '#16A34A26', texto: '#15803D' },
};

type Midia = { id: string; fase: string; tipo: string; origem?: string; finalidade?: string | null };
// Fotos do atendimento = fotos da O.S. (sem as do odômetro, que ficam só no deslocamento).
export const fotosDoAtendimento = <T extends Midia>(midias: T[]): T[] => midias.filter((m) => m.tipo === 'foto' && !m.origem);
export function grupoFinalidade<T extends Midia>(fotos: T[], f: Finalidade | null): T[] { return fotos.filter((m) => (m.finalidade ?? null) === f); }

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
