'use client';
import { lerPrefs } from './consent';
// Cliente do CRM da página de vendas. Só chave pública; toda validação e permissão ficam na Edge Function `crm`.
const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://znbaxawfobfeufioknau.supabase.co';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_GCGvV2NCxMYzLgXngHFx0Q_VTanhsoT';
export const SUPABASE_URL = BASE;
export const SUPABASE_KEY = KEY;

export async function crm<T = Record<string, unknown>>(acao: string, dados: Record<string, unknown> = {}, jwt?: string): Promise<T> {
  const r = await fetch(`${BASE}/functions/v1/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: KEY, ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}) },
    body: JSON.stringify({ acao, ...dados }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erro ?? 'Falha na comunicação. Tente novamente.'), { status: r.status });
  return j as T;
}

export async function crmCentral<T = Record<string, unknown>>(acao: string, dados: Record<string, unknown> = {}, jwt?: string): Promise<T> {
  const r = await fetch(`${BASE}/functions/v1/crm-central`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: KEY, ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}) },
    body: JSON.stringify({ acao, ...dados }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erro ?? 'Falha na comunicação. Tente novamente.'), { status: r.status });
  return j as T;
}

const LS = { vid: 'nn_vid', token: 'nn_token', nome: 'nn_nome', dispensado: 'nn_dispensou', utm: 'nn_utm' };
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navegação privada */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* */ } },
};
export function visitanteId(): string {
  let v = ls.get(LS.vid);
  if (!v || !/^[0-9a-f-]{36}$/i.test(v)) { v = crypto.randomUUID(); ls.set(LS.vid, v); }
  return v;
}
export const tokenSalvo = () => ls.get(LS.token);
export const salvarCadastro = (token: string, nome: string) => { ls.set(LS.token, token); ls.set(LS.nome, nome); };
export const limparCadastro = () => { ls.del(LS.token); ls.del(LS.nome); };
export const nomeSalvo = () => ls.get(LS.nome);
// Fechou sem cadastrar: não pergunta de novo por 14 dias.
export const dispensar = () => ls.set(LS.dispensado, String(Date.now()));
export const foiDispensado = () => { const t = Number(ls.get(LS.dispensado)); return !!t && Date.now() - t < 864e5; };

// UTM da primeira visita fica guardada (atribuição); uma nova campanha na URL sobrescreve.
export function utmAtual(): Record<string, string> {
  const o: Record<string, string> = {};
  try {
    new URLSearchParams(window.location.search).forEach((v, k) => { if (/^(utm_|gclid$|fbclid$|ref$)/.test(k)) o[k] = v; });
    if (Object.keys(o).length) { ls.set(LS.utm, JSON.stringify(o)); return o; }
    return JSON.parse(ls.get(LS.utm) ?? '{}');
  } catch { return o; }
}
export function origemAtual(): string {
  const u = utmAtual();
  if (u.utm_source) return u.utm_source;
  try { const h = document.referrer ? new URL(document.referrer).hostname : ''; return h && h !== location.hostname ? h : 'direto'; } catch { return 'direto'; }
}

// Eventos do CRM (silenciosos: nunca quebram a página).
export function crmEvento(tipo: string, detalhes: Record<string, string> = {}) {
  if (typeof window === 'undefined') return;
  if (!lerPrefs()?.analise) return; // registro de visitas do CRM só depois do consentimento de análise
  crm('evento', { vid: visitanteId(), token: tokenSalvo(), tipo, detalhes }).catch(() => {});
}
