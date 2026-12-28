// Leitura (somente servidor) dos documentos legais publicados e dos dados oficiais da empresa. Chave pública; o banco só devolve o que é público.
const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://znbaxawfobfeufioknau.supabase.co';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_GCGvV2NCxMYzLgXngHFx0Q_VTanhsoT';
export type DocLegal = { tipo: string; versao: number; titulo: string; conteudo: string; publicado_em: string } | null;
export type EmpresaLegal = { razao_social: string | null; nome_fantasia: string | null; cnpj: string | null; endereco: string | null; email_atendimento: string | null; email_privacidade: string | null; encarregado: string | null; whatsapp: string | null } | null;
async function rpc<T>(fn: string, body: Record<string, unknown> = {}): Promise<T | null> {
  try {
    const r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), next: { revalidate: 120 } });
    return r.ok ? ((await r.json()) as T) : null;
  } catch { return null; }
}
export const legalDoc = (tipo: string) => rpc<DocLegal>('legal_documento', { p_tipo: tipo });
export const legalEmpresa = () => rpc<EmpresaLegal>('legal_empresa');
