import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import { definirMarca } from '../marca';
import { useQueryClient } from '@tanstack/react-query';
import { iniciarCache, restaurarCache, limparCacheOffline, salvarPerfil, lerPerfil } from '../offlineCache';

export type Papel = 'proprietario' | 'gestor' | 'tecnico';
export type Empresa = { id: string; nome: string; responsavel: string; segmento: string | null; chave_pix: string | null; endereco?: Record<string, any>; logo_path: string | null; whatsapp: string | null; telefone: string | null; email: string | null; doc: string | null; garantia_padrao: string | null; campos_obrigatorios_conclusao: string[]; fotos_obrigatorias?: boolean; usar_despesas?: boolean; tipos_negocio?: string[] };
export type Sessao = {
  carregando: boolean; recuperando: boolean; session: Session | null; empresa: Empresa | null; papel: Papel | null;
  pode: (chave: string) => boolean; recarregar: () => Promise<void>; sair: () => Promise<void>;
};
const Ctx = createContext<Sessao | null>(null);

export function SessaoProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [papel, setPapel] = useState<Papel | null>(null);
  const [permissoes, setPermissoes] = useState<Set<string>>(new Set());
  const qc = useQueryClient();
  const [recuperando, setRecuperando] = useState(false);

  // Sem rede: usa o último perfil salvo deste usuário (só se ainda não há empresa carregada).
  const usarPerfilSalvo = useCallback(async (uid: string) => {
    const p = await lerPerfil<{ emp: Empresa; papel: Papel; perms: string[] }>(uid); if (!p) return;
    setEmpresa((atual) => atual ?? p.emp); setPapel((atual) => atual ?? p.papel); setPermissoes((atual) => (atual.size ? atual : new Set(p.perms)));
  }, []);

  const carregarEmpresa = useCallback(async (s: Session | null) => {
    if (!s) { setEmpresa(null); setPapel(null); setPermissoes(new Set()); definirMarca({}); return; }
    // Falha de rede/renovação de sessão NÃO pode zerar empresa e permissões (o menu sumiria até a próxima recarga).
    const q1 = await supabase.from('membros').select('papel, permissoes_extra, empresas(*, assinaturas(status))').eq('user_id', s.user.id).eq('ativo', true);
    if (q1.error) { await usarPerfilSalvo(s.user.id); return; }
    // Com mais de uma empresa, abre a que tem assinatura em vigor (nunca uma pendente por engano); sem isso, a primeira.
    const VIGENTE = ['ativa', 'cortesia', 'liberada_manual', 'em_teste'];
    const stDe = (x: any) => { const a = x?.empresas?.assinaturas; return (Array.isArray(a) ? a[0] : a)?.status as string | undefined; };
    const lista = (q1.data ?? []) as any[];
    const m = lista.find((x) => VIGENTE.includes(stDe(x) ?? '')) ?? lista[0] ?? null;
    if (m?.empresas) delete (m.empresas as any).assinaturas;
    if (!m || !m.empresas) { setEmpresa(null); setPapel(null); setPermissoes(new Set()); return; }
    const q2 = await supabase.from('permissoes_papel').select('chave').eq('papel', m.papel);
    if (q2.error) { await usarPerfilSalvo(s.user.id); return; }
    const base = q2.data;
    const set = new Set((base ?? []).map((r) => r.chave as string));
    for (const [k, v] of Object.entries((m.permissoes_extra ?? {}) as Record<string, boolean>)) { if (v) set.add(k); else set.delete(k); }
    const emp = m.empresas as unknown as Empresa & { cor_primaria?: string | null; cor_secundaria?: string | null; tema_preferido?: 'claro' | 'escuro' | null }; definirMarca({ primaria: emp.cor_primaria, secundaria: emp.cor_secundaria, tema: emp.tema_preferido });
    setEmpresa(emp); setPapel(m.papel as Papel); setPermissoes(set);
    void salvarPerfil(s.user.id, { emp, papel: m.papel, perms: [...set] });
  }, [usarPerfilSalvo]);

  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(async ({ data }) => { if (!vivo) return; setSession(data.session); if (data.session) await restaurarCache(qc, data.session.user.id); await carregarEmpresa(data.session); if (vivo) setCarregando(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecuperando(true); if (e === 'SIGNED_OUT') setRecuperando(false); setSession(s); if (e !== 'TOKEN_REFRESHED') void carregarEmpresa(s); });
    return () => { vivo = false; sub.subscription.unsubscribe(); };
  }, [carregarEmpresa, qc]);

  // Salva uma cópia de leitura dos dados do usuário logado; se a sessão acabar por outro caminho, apaga a cópia.
  const uid = session?.user.id;
  useEffect(() => { if (!uid) { void limparCacheOffline(); return; } return iniciarCache(qc, uid); }, [uid, qc]);

  const valor = useMemo<Sessao>(() => ({
    carregando, recuperando, session, empresa, papel, pode: (c) => permissoes.has(c),
    recarregar: async () => { setRecuperando(false); const { data } = await supabase.auth.getSession(); await carregarEmpresa(data.session); },
    sair: async () => { await limparCacheOffline(); qc.clear(); await supabase.auth.signOut(); },
  }), [carregando, recuperando, session, empresa, papel, permissoes, carregarEmpresa]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
export function useSessao(): Sessao {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSessao fora do SessaoProvider');
  return c;
}
