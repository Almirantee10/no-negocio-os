// Guarda no aparelho os arquivos (fotos) que aguardam envio. Web: IndexedDB (localStorage é pequeno demais). Celular: pasta do app.
import { Platform } from 'react-native';
const DB = 'nn-midias-pendentes'; const ST = 'blobs';
function abrir(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function idb<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((res, rej) => { const tx = db.transaction(ST, modo); const rq = f(tx.objectStore(ST)); tx.oncomplete = () => { db.close(); res(rq.result); }; tx.onerror = () => { db.close(); rej(tx.error); }; tx.onabort = () => { db.close(); rej(tx.error); }; });
}
async function fs() { return await import('expo-file-system/legacy'); }
const dirNative = async () => { const f = await fs(); const d = (f.documentDirectory ?? '') + 'fila-midias/'; await f.makeDirectoryAsync(d, { intermediates: true }).catch(() => undefined); return d; };

/** Copia o arquivo (uri do seletor/câmera) para o armazenamento do app. Lança erro se não couber/não puder gravar. */
export async function salvarBlob(id: string, uri: string): Promise<void> {
  if (Platform.OS === 'web') { const buf = await (await fetch(uri)).arrayBuffer(); await idb('readwrite', (s) => s.put(buf, id)); return; }
  const f = await fs(); await f.copyAsync({ from: uri, to: (await dirNative()) + id });
}
export async function lerBlob(id: string): Promise<ArrayBuffer | null> {
  if (Platform.OS === 'web') { const b = await idb<ArrayBuffer | undefined>('readonly', (s) => s.get(id) as IDBRequest<ArrayBuffer | undefined>); return b ?? null; }
  const f = await fs(); const u = (await dirNative()) + id; const i = await f.getInfoAsync(u); return i.exists ? await (await fetch(u)).arrayBuffer() : null;
}
export async function apagarBlob(id: string): Promise<void> {
  try {
    if (Platform.OS === 'web') { await idb('readwrite', (s) => s.delete(id)); return; }
    const f = await fs(); await f.deleteAsync((await dirNative()) + id, { idempotent: true });
  } catch { /* ignora */ }
}
