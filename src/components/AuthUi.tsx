import React from 'react';
import { ActivityIndicator, useWindowDimensions, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { Logo } from './Logo';

// Peças compactas das telas de entrada (login e recuperação de senha). Só visual: nenhuma regra de autenticação aqui.
export function AuthTela({ titulo, descricao, children }: { titulo: string; descricao: string; children: React.ReactNode }) {
  const t = useTheme(); const { width, height } = useWindowDimensions(); const celular = width < 600;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: celular && height < 900 ? 'flex-start' : 'center', alignItems: 'center', paddingHorizontal: 24, paddingTop: celular ? 36 : 24, paddingBottom: 24 }}>
        <View style={{ width: '100%', maxWidth: 400 }}>
          <View style={{ marginBottom: 28 }}><Logo variante="horizontal" largura={150} testID="logo-entrar" /></View>
          <Text accessibilityRole="header" style={{ color: t.fg, fontSize: 28, fontWeight: '800', letterSpacing: -0.5, marginBottom: 6 }}>{titulo}</Text>
          <Text style={{ color: t.muted, fontSize: 15, lineHeight: 21, marginBottom: 22 }}>{descricao}</Text>
          {children}
          <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', marginTop: 28 }}>© {new Date().getFullYear()} No Negócio | Todos os direitos reservados.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AuthCampo({ rotulo, senha, ...rest }: TextInputProps & { rotulo: string; senha?: boolean }) {
  const t = useTheme(); const [ver, setVer] = React.useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: t.fg, fontSize: 14, fontWeight: '600', marginBottom: 6 }}>{rotulo}</Text>
      <View style={{ justifyContent: 'center' }}>
        <TextInput accessibilityLabel={rotulo} placeholderTextColor={t.muted} secureTextEntry={senha && !ver} maxLength={300} {...rest}
          style={[{ height: 46, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.bg, color: t.fg, paddingHorizontal: 14, paddingRight: senha ? 46 : 14, fontSize: 15 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
        {senha ? <Pressable accessibilityRole="button" accessibilityLabel={ver ? 'Ocultar senha' : 'Mostrar senha'} onPress={() => setVer(!ver)} hitSlop={8} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={ver ? 'eye-off-outline' : 'eye-outline'} size={20} color={t.muted} />
        </Pressable> : null}
      </View>
    </View>
  );
}

export function AuthBotao({ titulo, onPress, carregando, testID }: { titulo: string; onPress: () => void; carregando?: boolean; testID?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ busy: !!carregando, disabled: !!carregando }} testID={testID} disabled={carregando} onPress={onPress}
      style={{ height: 46, borderRadius: 10, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', opacity: carregando ? 0.85 : 1, marginTop: 4 }}>
      {carregando ? <ActivityIndicator size="small" color={t.onPrimary} /> : <Text style={{ color: t.onPrimary, fontSize: 15, fontWeight: '700' }}>{titulo}</Text>}
    </Pressable>
  );
}

export function AuthLink({ href, children, align = 'left' }: { href: any; children: React.ReactNode; align?: 'left' | 'right' | 'center' }) {
  const t = useTheme();
  return <View style={{ alignItems: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start' }}><Link href={href} accessibilityRole="link"><Text style={{ color: t.primary, fontSize: 14, fontWeight: '600' }}>{children}</Text></Link></View>;
}
export function AuthMsg({ tipo, texto }: { tipo: 'erro' | 'ok'; texto: string }) {
  const t = useTheme();
  return <Text accessibilityRole="alert" style={{ color: tipo === 'erro' ? t.danger : t.primary, fontSize: 14, marginBottom: 12 }}>{texto}</Text>;
}
