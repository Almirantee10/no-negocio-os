// Fila de envio (outbox) das O.S. feitas sem internet. Cada item é salvo no aparelho e enviado em ordem quando a conexão volta.
// Idempotência: o ID da O.S. é gerado no aparelho; reenviar não duplica (insert ignora 23505, itens substituem, status confere o atual).
import { lerArquivo, gravarArquivo } from './offlineCache';
import { apagarBlob } from './blobStore';

export type TipoFila = 'os.criar' | 'os.atualizar' | 'os.itens' | 'os.status' | 'os.midia' | 'os.assinatura';
export type ItemFila = { id: string; tipo: TipoFila; osId: string; payload: any; resumo: string; criadoEm: number; estado: 'pendente' | 'erro' | 'conflito'; erro?: string; base?: string | null; forcar?: boolean };
const ARQ = 'nn-fila-envio.json';
let userId: string | null = null; let fila: ItemFila[] = []; let carregada = false; let rodando = false;
const ouvintes = new Set<() => void>(); const avisa = () => ouvintes.forEach((f) => f());
export const assinarFila = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const lerFila = () => fila;
async function salvar() { await gravarArquivo(ARQ, JSON.stringify({ userId, fila })); avisa(); }

/** Erro de rede (sem resposta do servidor) ≠ erro de regra de negócio (servidor respondeu e recusou). */
export function ehErroRede(e: any): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (e?.rede === true) return true;
  const code = e?.code; if (code) return false;
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout/i.test(String(e?.message ?? e));
}
export const estaOnline = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false);

export async function carregarFila(uid: string) {
  userId = uid; carregada = true; fila = [];
  const txt = await lerArquivo(ARQ);
  if (txt) { try { const c = JSON.parse(txt); if (c.userId === uid) fila = c.fila ?? []; } catch { /* arquivo ilegível: começa vazia */ } }
  avisa();
}
export async function enfileirar(tipo: TipoFila, osId: string, payload: any, resumo: string, base?: string | null): Promise<void> {
  if (!carregada) throw new Error('Não foi possível guardar a alteração neste aparelho.');
  fila = [...fila, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, tipo, osId, payload, resumo, criadoEm: Date.now(), estado: 'pendente', base: base ?? null }];
  await salvar();
}
export async function descartar(id: string) { const it = fila.find((x) => x.id === id); if (it?.tipo === 'os.midia') await apagarBlob(it.payload.blobId); fila = fila.filter((x) => x.id !== id); await salvar(); }
export async function tentarDeNovo(id: string) { fila = fila.map((x) => (x.id === id ? { ...x, estado: 'pendente', erro: undefined } : x)); await salvar(); }
/** Conflito: o usuário escolheu enviar a sua versão por cima da que está no servidor. */
export async function enviarMesmoAssim(id: string) { fila = fila.map((x) => (x.id === id ? { ...x, estado: 'pendente', erro: undefined, forcar: true } : x)); await salvar(); }
export const pendentesCriar = () => fila.filter((x) => x.tipo === 'os.criar');

/** Envia a fila em ordem. `exec` executa 1 item e lança erro (com .rede=true se for falta de conexão). */
export async function processarFila(exec: (i: ItemFila) => Promise<string | void>): Promise<number> {
  if (rodando || !carregada) return 0; rodando = true; let enviados = 0;
  try {
    const bloqueadas = new Set<string>();
    for (const id0 of fila.map((x) => x.id)) {
      const item = fila.find((x) => x.id === id0); if (!item) continue; // sempre o estado mais recente (a base pode ter mudado)
      if (item.estado !== 'pendente' || bloqueadas.has(item.osId)) { bloqueadas.add(item.osId); continue; } // erro numa O.S. segura as seguintes dela, para manter a ordem
      try {
        const novaBase = await exec(item); fila = fila.filter((x) => x.id !== item.id); enviados++;
        if (novaBase) fila = fila.map((x) => (x.osId === item.osId && x.base ? { ...x, base: novaBase } : x)); // as próprias alterações já enviadas não contam como conflito
        await salvar();
      }
      catch (e: any) {
        if (ehErroRede(e)) break; // sem conexão: tenta de novo depois, sem perder nada
        fila = fila.map((x) => (x.id === item.id ? { ...x, estado: e?.code === 'conflito' ? 'conflito' : 'erro', erro: String(e?.message ?? 'Não foi possível enviar.').slice(0, 200) } : x)); bloqueadas.add(item.osId); await salvar();
      }
    }
  } finally { rodando = false; }
  return enviados;
}
