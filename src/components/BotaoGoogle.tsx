import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { Icone } from './Icone';
import { entrarComGoogle, loginSocialDisponivel } from '../lib/oauth';

/** "Continuar com Google". `antes` roda antes de sair para o Google (validar aceite dos termos); retorne false para cancelar. */
export function BotaoGoogle({ antes, onErro, testID = 'entrar-google' }: { antes?: () => boolean; onErro: (m: string) => void; testID?: string }) {
  const t = useTheme(); const [carregando, setCarregando] = useState(false);
  if (!loginSocialDisponivel()) return null;
  const ir = async () => { if (carregando) return; if (antes && !antes()) return; setCarregando(true); const e = await entrarComGoogle(); if (e) { setCarregando(false); onErro(e); } };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Continuar com Google" onPress={ir} disabled={carregando} style={{ minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: t.border, backgroundColor: t.claro ? '#FFFFFF' : t.campo, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 12, opacity: carregando ? 0.6 : 1 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontWeight: '900', fontSize: 14, color: '#4285F4' }}>G</Text></View>
      <Text style={{ color: t.fg, fontWeight: '700', fontSize: 15 }}>{carregando ? 'Abrindo o Google…' : 'Continuar com Google'}</Text>
    </Pressable>
  );
}
