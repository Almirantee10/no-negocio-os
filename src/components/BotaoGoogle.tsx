import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { Icone } from './Icone';
import { entrarComGoogle, loginSocialDisponivel } from '../lib/oauth';

/** Logotipo oficial "G" do Google (4 cores). O botão só existe na web, então o SVG é seguro. */
function GLogo() {
  return React.createElement('svg', { width: 26, height: 26, viewBox: '0 0 48 48', 'aria-hidden': true },
    React.createElement('path', { fill: '#EA4335', d: 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z' }),
    React.createElement('path', { fill: '#4285F4', d: 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z' }),
    React.createElement('path', { fill: '#FBBC05', d: 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z' }),
    React.createElement('path', { fill: '#34A853', d: 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z' }));
}

/** "Continuar com Google". `antes` roda antes de sair para o Google (validar aceite dos termos); retorne false para cancelar. */
export function BotaoGoogle({ antes, onErro, testID = 'entrar-google' }: { antes?: () => boolean; onErro: (m: string) => void; testID?: string }) {
  const t = useTheme(); const [carregando, setCarregando] = useState(false);
  if (!loginSocialDisponivel()) return null;
  const ir = async () => { if (carregando) return; if (antes && !antes()) return; setCarregando(true); const e = await entrarComGoogle(); if (e) { setCarregando(false); onErro(e); } };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Continuar com Google" onPress={ir} disabled={carregando} style={{ minHeight: 60, borderRadius: 14, borderWidth: 2, borderColor: t.claro ? '#1F2937' : '#FFFFFF', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4, opacity: carregando ? 0.6 : 1 }}>
      <GLogo />
      <Text style={{ color: '#1F2937', fontWeight: '800', fontSize: 17 }}>{carregando ? 'Abrindo o Google…' : 'Continuar com Google'}</Text>
    </Pressable>
  );
}

/** Divisor "ou" com linhas pontilhadas dos dois lados (aparece junto do botão Google, só na web). */
export function DivisorOu() {
  const t = useTheme();
  if (!loginSocialDisponivel()) return null;
  const linha = { flex: 1, height: 0, borderTopWidth: 1.5, borderStyle: 'dotted' as const, borderColor: t.border };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2, marginBottom: 16 }}>
      <View style={linha} /><Text style={{ color: t.muted, fontSize: 14, fontWeight: '700' }}>ou</Text><View style={linha} />
    </View>
  );
}
