import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../lib/useTheme';
import { Botao, Campo, Erro } from '../ui';

export function useNivelMfa() {
  return useQuery({ queryKey: ['mfa-nivel'], staleTime: 0, queryFn: async () => {
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(); if (error) throw error;
    const f = await supabase.auth.mfa.listFactors(); const totp = (f.data?.totp ?? []).filter((x) => x.status === 'verified');
    return { atual: data.currentLevel, proximo: data.nextLevel, fatores: totp };
  } });
}
// Tela de verificação: quem cadastrou o segundo fator precisa digitar o código do aplicativo autenticador para abrir a Central Administrativa.
export function DesafioMfa({ fatorId, onOk }: { fatorId: string; onOk: () => void }) {
  const t = useTheme(); const [cod, setCod] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ocupado, setOcupado] = useState(false);
  async function verificar() {
    setErro(null); setOcupado(true);
    try {
      const c = await supabase.auth.mfa.challenge({ factorId: fatorId }); if (c.error) throw c.error;
      const v = await supabase.auth.mfa.verify({ factorId: fatorId, challengeId: c.data.id, code: cod.replace(/\D/g, '') }); if (v.error) throw v.error;
      await supabase.auth.refreshSession(); onOk();
    } catch (e: any) { setErro(/invalid|inválid/i.test(e?.message ?? '') ? 'Código incorreto ou expirado. Tente novamente.' : 'Não foi possível verificar o código.'); } finally { setOcupado(false); }
  }
  return (
    <View testID="mfa-desafio" style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
      <Text accessibilityRole="header" style={{ color: t.fg, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>Verificação em duas etapas</Text>
      <Text style={{ color: t.muted, textAlign: 'center', maxWidth: 360 }}>Digite o código de 6 dígitos do seu aplicativo autenticador para abrir a Central Administrativa.</Text>
      <View style={{ width: '100%', maxWidth: 320, gap: 10 }}>
        <Campo rotulo="Código" value={cod} onChangeText={(v) => setCod(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" testID="mfa-codigo" />
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Verificar" onPress={verificar} carregando={ocupado} desabilitado={cod.length !== 6} testID="mfa-verificar" />
      </View>
    </View>
  );
}
export function useRecarregarMfa() { const qc = useQueryClient(); return () => { void qc.invalidateQueries(); }; }
