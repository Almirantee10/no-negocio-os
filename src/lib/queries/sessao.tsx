import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import { definirMarca } from '../marca';

export type Papel = 'proprietario' | 'gestor' | 'tecnico';
export type Empresa = { id: string; nome: string; responsavel: string; segmento: string | null; chave_pix: string | null; endereco?: Record<string, any>; logo_path: string | null; whatsapp: string | null; telefone: string | null; email: string | null; doc: string | null; garantia_padrao: string | null; campos_obrigatorios_conclusao: string[]; fotos_obrigatorias?: boolean; usar_despesas?: boolean; tipos_negocio?: string[] };
export type Sessao = {
  carregando: boolean; session: Session | null; empresa: Empresa | null; papel: Papel | null;
  pode: (chave: string) => boolean; recarregar: () => Promise<void>; sair: () => Promise<void>;
};
const Ctx = createContext<Sessao | null>(null);

export function SessaoProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [papel, setPapel] = useState<Papel | null>(null);
  const [permissoes, setPermissoes] = useState<Set<string>>(new Set());

  const carregarEmpresa = useCallback(async (s: Session | null) => {
    if (!s) { setEmpresa(null); setPapel(null); setPermissoes(new Set()); definirMarca({}); return; }
    // Falha de rede/renovação de sessão NÃO pode zerar empresa e permissões (o menu sumiria até a próxima recarga).
    const q1 = await supabase.from('membros').select('papel, permissoes_extra, empresas(*)').eq('user_id', s.user.id).eq('ativo', true).limit(1).maybeSingle();
    if (q1.error) return;
    const m = q1.data;
    if (!m || !m.empresas) { setEmpresa(null); setPapel(null); setPermissoes(new Set()); return; }
    const q2 = await supabase.from('permissoes_papel').select('chave').eq('papel', m.papel);
    if (q2.error) return;
    const base = q2.data;
    const set = new Set((base ?? []).map((r) => r.chave as string));
    for (const [k, v] of Object.entries((m.permissoes_extra ?? {}) as Record<string, boolean>)) { if (v) set.add(k); else set.delete(k); }
    const emp = m.empresas as unknown as Empresa & { cor_primaria?: string | null; cor_secundaria?: string | null; tema_preferido?: 'claro' | 'escuro' | null }; definirMarca({ primaria: emp.cor_primaria, secundaria: emp.cor_secundaria, tema: emp.tema_preferido });
    setEmpresa(emp); setPapel(m.papel as Papel); setPermissoes(set);
  }, []);

  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(async ({ data }) => { if (!vivo) return; setSession(data.session); await carregarEmpresa(data.session); if (vivo) setCarregando(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { setSession(s); if (e !== 'TOKEN_REFRESHED') void carregarEmpresa(s); });
    return () => { vivo = false; sub.subscription.unsubscribe(); };
  }, [carregarEmpresa]);

  const valor = useMemo<Sessao>(() => ({
    carregando, session, empresa, papel, pode: (c) => permissoes.has(c),
    recarregar: async () => { const { data } = await supabase.auth.getSession(); await carregarEmpresa(data.session); },
    sair: async () => { await supabase.auth.signOut(); },
  }), [carregando, session, empresa, papel, permissoes, carregarEmpresa]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
export function useSessao(): Sessao {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSessao fora do SessaoProvider');
  return c;
}
