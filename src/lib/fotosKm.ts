// Fotos do odômetro (aba KM) aparecem automaticamente na aba Fotos: KM inicial → "Antes", KM final → "Depois".
// A foto continua guardada só em os_deslocamentos (uma única cópia): por isso entra UMA vez na contagem do plano, mantém a data/hora original
// e permanece ao fechar/reabrir a O.S. Remover a foto do KM é feito na aba KM.
export type MidiaFoto = { id: string; path: string; fase: string; tipo: string; legenda: string | null; criado_em: string; origem?: 'km_inicial' | 'km_final' };
type Desl = { id: string; criado_em: string; foto_ini_path?: string | null; foto_ini_em?: string | null; foto_fim_path?: string | null; foto_fim_em?: string | null };
export function fotosDoKm(desl: Desl[]): MidiaFoto[] {
  const r: MidiaFoto[] = [];
  for (const d of desl) {
    if (d.foto_ini_path) r.push({ id: `km-ini-${d.id}`, path: d.foto_ini_path, fase: 'antes', tipo: 'foto', legenda: 'Odômetro inicial', criado_em: d.foto_ini_em ?? d.criado_em, origem: 'km_inicial' });
    if (d.foto_fim_path) r.push({ id: `km-fim-${d.id}`, path: d.foto_fim_path, fase: 'depois', tipo: 'foto', legenda: 'Odômetro final', criado_em: d.foto_fim_em ?? d.criado_em, origem: 'km_final' });
  }
  return r;
}
// Junta as fotos da O.S. com as do KM (sem duplicar caminhos já presentes) em ordem cronológica.
export function juntarFotos<T extends { path: string; criado_em: string }>(midias: T[], desl: Desl[]): (T | MidiaFoto)[] {
  const usados = new Set(midias.map((m) => m.path));
  return [...midias, ...fotosDoKm(desl).filter((f) => !usados.has(f.path))].sort((a, b) => new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime());
}
