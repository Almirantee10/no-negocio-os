// Preferências de cookies. Opcionais (análise e publicidade) só carregam depois do "sim" do visitante.
export type Prefs = { analise: boolean; publicidade: boolean };
const K = 'ck_prefs_v1';
export function lerPrefs(): Prefs | null {
  try { const j = JSON.parse(window.localStorage.getItem(K) ?? 'null'); return j && typeof j.analise === 'boolean' ? { analise: j.analise, publicidade: !!j.publicidade } : null; } catch { return null; }
}
export function salvarPrefs(p: Prefs) {
  try { window.localStorage.setItem(K, JSON.stringify({ ...p, em: new Date().toISOString() })); } catch { /* sem storage */ }
  window.dispatchEvent(new Event('ck-prefs'));
}
