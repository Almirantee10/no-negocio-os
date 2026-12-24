// Modo off-line, fase 1: guarda no aparelho uma cópia de LEITURA das O.S. e cadastros recentes (não envia nada, não guarda senhas/chaves).
// Web: localStorage. Celular: arquivo no armazenamento do app. A cópia é por usuário e é apagada ao sair da conta.
import { Platform } from 'react-native';
import { dehydrate, hydrate, type QueryClient } from '@tanstack/react-query';

const ARQ_LEITURA = 'nn-cache-leitura.json';
const ARQ_PERFIL = 'nn-cache-perfil.json';
const PREFIXOS = new Set(['os', 'cad', 'cad-vinc', 'tipos-cat', 'estrutura-cat', 'cliente', 'clientes', 'agenda', 'eq-extra', 'checklist-modelos', 'catalogo', 'pref', 'os-fotos-uso', 'os-agendaveis', 'dashboard', 'equipe', 'equipe-vagas', 'equipe-nomes', 'equipamentos-lista', 'equip-cliente', 'dados-pagamento', 'orcs-livres']);
const SECUNDARIOS = new Set(['dashboard', 'agenda', 'os-fotos-uso', 'os-agendaveis', 'dados-pagamento']);
const TERCIARIOS = new Set(['os', 'eq-extra', 'orcs-livres', 'equipamentos-lista']); // descartados primeiro se a cópia ficar grande
const MAX_BYTES = 4_500_000; // limite de segurança (localStorage costuma aceitar ~5 MB)
const VALIDADE_MS = 14 * 24 * 3600 * 1000;
async function fs() { return await import('expo-file-system/legacy'); }

async function ler(ARQ: string = ARQ_LEITURA): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return typeof localStorage !== 'undefined' ? localStorage.getItem(ARQ) : null;
    const f = await fs(); if (!f.documentDirectory) return null; const u = f.documentDirectory + ARQ; const i = await f.getInfoAsync(u); return i.exists ? await f.readAsStringAsync(u) : null;
  } catch { return null; }
}
async function gravar(txt: string, ARQ: string = ARQ_LEITURA): Promise<void> {
  try {
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.setItem(ARQ, txt); return; }
    const f = await fs(); if (f.documentDirectory) await f.writeAsStringAsync(f.documentDirectory + ARQ, txt);
  } catch { /* best-effort (cota cheia etc.) */ }
}
export async function limparCacheOffline(): Promise<void> {
  await apagar(ARQ_LEITURA); await apagar(ARQ_PERFIL);
}
async function apagar(ARQ: string): Promise<void> {
  try {
    if (Platform.OS === 'web') { if (typeof localStorage !== 'undefined') localStorage.removeItem(ARQ); return; }
    const f = await fs(); if (f.documentDirectory) await f.deleteAsync(f.documentDirectory + ARQ, { idempotent: true });
  } catch { /* ignora */ }
}

/** Carrega a cópia salva (só se for do mesmo usuário e recente) para dentro do React Query. */
export async function restaurarCache(qc: QueryClient, userId: string): Promise<void> {
  const txt = await ler(); if (!txt) return;
  try {
    const c = JSON.parse(txt) as { userId: string; em: number; estado: Parameters<typeof hydrate>[1] };
    if (c.userId !== userId || Date.now() - c.em > VALIDADE_MS) { await apagar(ARQ_LEITURA); return; }
    hydrate(qc, c.estado);
  } catch { await apagar(ARQ_LEITURA); }
}

/** Passa a salvar (com atraso) toda mudança de dados de leitura. Devolve a função que para o monitoramento. */
export function iniciarCache(qc: QueryClient, userId: string): () => void {
  let t: ReturnType<typeof setTimeout> | null = null;
  const salvar = () => {
    t = null;
    const montar = (nivel: number) => JSON.stringify({ userId, em: Date.now(), estado: dehydrate(qc, { shouldDehydrateQuery: (q) => q.state.status === 'success' && PREFIXOS.has(String(q.queryKey[0])) && !(nivel >= 1 && SECUNDARIOS.has(String(q.queryKey[0]))) && !(nivel >= 2 && TERCIARIOS.has(String(q.queryKey[0]))) }) });
    let txt = montar(0);
    if (txt.length > MAX_BYTES) txt = montar(1);
    if (txt.length > MAX_BYTES) txt = montar(2); // cópia grande: mantém o essencial (clientes, cadastros...) e descarta painéis
    if (txt.length <= MAX_BYTES) void gravar(txt);
  };
  const off = qc.getQueryCache().subscribe((e) => { if (e.type === 'updated' && e.action.type === 'success' && !t) t = setTimeout(salvar, 2500); });
  return () => { off(); if (t) clearTimeout(t); };
}

/** Última empresa/papel/permissões conhecidos do usuário: permite abrir o app sem rede (o servidor revalida ao reconectar). */
export async function salvarPerfil(userId: string, dados: unknown): Promise<void> { await gravar(JSON.stringify({ userId, dados }), ARQ_PERFIL); }
export async function lerPerfil<T>(userId: string): Promise<T | null> {
  const txt = await ler(ARQ_PERFIL); if (!txt) return null;
  try { const c = JSON.parse(txt) as { userId: string; dados: T }; return c.userId === userId ? c.dados : null; } catch { return null; }
}

export const lerArquivo = (nome: string) => ler(nome);
export const gravarArquivo = (nome: string, txt: string) => gravar(txt, nome);
