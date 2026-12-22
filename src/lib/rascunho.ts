// Rascunho local da O.S. (campos/itens ainda não sincronizados): web usa localStorage; celular usa arquivo no armazenamento do app.
import { Platform } from 'react-native';

const nome = (id: string) => `os-rascunho-${id}.json`;
async function fs() { return await import('expo-file-system/legacy'); }

export async function salvarRascunho(id: string, dados: unknown): Promise<void> {
  try {
    const txt = JSON.stringify(dados);
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.setItem(nome(id), txt); return; }
    const f = await fs(); if (f.documentDirectory) await f.writeAsStringAsync(f.documentDirectory + nome(id), txt);
  } catch { /* rascunho é best-effort */ }
}
export async function lerRascunho<T = any>(id: string): Promise<T | null> {
  try {
    if (Platform.OS === 'web') { const r = typeof localStorage !== 'undefined' ? localStorage.getItem(nome(id)) : null; return r ? JSON.parse(r) : null; }
    const f = await fs(); if (!f.documentDirectory) return null; const uri = f.documentDirectory + nome(id);
    const info = await f.getInfoAsync(uri); return info.exists ? JSON.parse(await f.readAsStringAsync(uri)) : null;
  } catch { return null; }
}
export async function apagarRascunho(id: string): Promise<void> {
  try {
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.removeItem(nome(id)); return; }
    const f = await fs(); if (f.documentDirectory) await f.deleteAsync(f.documentDirectory + nome(id), { idempotent: true });
  } catch { /* ignora */ }
}
