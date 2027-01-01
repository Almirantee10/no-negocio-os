import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '../src/lib/useTheme';
import { confirmarEmailComToken } from '../src/lib/emailVerificacao';

// Página aberta pelo link do e-mail: funciona com ou sem login.
export default function ConfirmarEmail() {
  const t = useTheme(); const { t: token } = useLocalSearchParams<{ t?: string }>(); const qc = useQueryClient();
  const [est, setEst] = useState<'carregando' | 'ok' | 'erro'>('carregando'); const [msg, setMsg] = useState('');
  useEffect(() => { let vivo = true; (async () => {
    if (!token) { setEst('erro'); setMsg('Link inválido.'); return; }
    const r = await confirmarEmailComToken(String(token)); if (!vivo) return;
    if (r.ok) { setEst('ok'); void qc.invalidateQueries({ queryKey: ['email-verificacao'] }); } else { setEst('erro'); setMsg(r.erro ?? 'Link inválido.'); }
  })(); return () => { vivo = false; }; }, [token, qc]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: t.bg }}>
      <View testID="confirmar-email" style={{ width: '100%', maxWidth: 420, backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 24, gap: 14, alignItems: 'center' }}>
        {est === 'carregando' ? <><ActivityIndicator color={t.primary} /><Text style={{ color: t.fg }}>Confirmando seu e-mail…</Text></> : null}
        {est === 'ok' ? <><Text style={{ color: t.fg, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>E-mail confirmado!</Text><Text style={{ color: t.muted, textAlign: 'center' }}>Obrigado. Sua conta está com o e-mail verificado.</Text></> : null}
        {est === 'erro' ? <><Text style={{ color: t.fg, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>Não foi possível confirmar</Text><Text testID="confirmar-email-erro" style={{ color: t.muted, textAlign: 'center' }}>{msg}</Text></> : null}
        {est !== 'carregando' ? <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={{ minHeight: 46, paddingHorizontal: 20, borderRadius: 10, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '800' }}>Ir para o aplicativo</Text></Pressable> : null}
      </View>
    </View>
  );
}
