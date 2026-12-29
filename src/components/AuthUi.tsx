import React from 'react';
import { ActivityIndicator, useWindowDimensions, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Link } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { Logo } from './Logo';
import { Icone, type NomeIcone } from './Icone';

// Peças compactas das telas de entrada (login, recuperação de senha, contratação). Só visual: nenhuma regra de autenticação aqui.
// Referência: telas de acesso simples e estreitas; formulário centralizado de até 340 px, campos e botões de 44 px, cantos de 8 px.
const ALTURA = 44;
const RAIO = 8;
const SITE = 'https://nonegocioos.com.br';

export function AuthTela({ titulo, descricao, children, largura = 340 }: { titulo: string; descricao: string; children: React.ReactNode; largura?: number }) {
  const t = useTheme(); const { width, height } = useWindowDimensions(); const celular = width < 600;
  const margem = width < 360 ? 20 : celular ? 28 : 24;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.claro ? '#FFFFFF' : t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: celular && height < 760 ? 'flex-start' : 'center', alignItems: 'center', paddingHorizontal: margem, paddingTop: celular ? 40 : 24, paddingBottom: 24 }}>
        <View style={{ width: '100%', maxWidth: largura }}>
          <View style={{ alignItems: 'center', marginBottom: 26 }}><Logo variante="horizontal" largura={168} testID="logo-entrar" alinhar="center" /></View>
          <Text accessibilityRole="header" style={{ color: t.fg, fontSize: 24, fontWeight: '600', letterSpacing: -0.3, textAlign: 'center', marginBottom: 4 }}>{titulo}</Text>
          <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: 24 }}>{descricao}</Text>
          {children}
          <View style={{ marginTop: 28, alignItems: 'center', gap: 6 }}>
            <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
              <Text accessibilityRole="link" onPress={() => void Linking.openURL(`${SITE}/politica-de-privacidade`)} style={{ textDecorationLine: 'underline' }}>Política de privacidade</Text>
              {'  ·  '}
              <Text accessibilityRole="link" onPress={() => void Linking.openURL(`${SITE}/termos-de-uso`)} style={{ textDecorationLine: 'underline' }}>Termos de uso</Text>
            </Text>
            <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center' }}>© {new Date().getFullYear()} No Negócio | Todos os direitos reservados.</Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AuthCampo({ rotulo, senha, icone, ...rest }: TextInputProps & { rotulo: string; senha?: boolean; icone?: NomeIcone }) {
  const t = useTheme(); const [ver, setVer] = React.useState(false); const [foco, setFoco] = React.useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: t.fg, fontSize: 13, fontWeight: '500', marginBottom: 5 }}>{rotulo}</Text>
      <View style={{ justifyContent: 'center' }}>
        {icone ? <View pointerEvents="none" style={{ position: 'absolute', left: 12, zIndex: 1 }}><Icone nome={icone} tamanho={18} cor={foco ? t.primary : t.muted} /></View> : null}
        <TextInput accessibilityLabel={rotulo} placeholderTextColor={t.muted} secureTextEntry={senha && !ver} maxLength={300} {...rest}
          onFocus={(e) => { setFoco(true); rest.onFocus?.(e); }} onBlur={(e) => { setFoco(false); rest.onBlur?.(e); }}
          style={[{ height: ALTURA, borderRadius: RAIO, borderWidth: 1, borderColor: foco ? t.primary : t.bordaCampo, backgroundColor: t.campo, color: t.fg, paddingLeft: icone ? 38 : 12, paddingRight: senha ? 44 : 12, fontSize: 15, fontWeight: '400' }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
        {senha ? <Pressable accessibilityRole="button" accessibilityLabel={ver ? 'Ocultar senha' : 'Mostrar senha'} onPress={() => setVer(!ver)} hitSlop={8} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome={ver ? 'EyeSlash' : 'Eye'} tamanho={19} cor={t.muted} />
        </Pressable> : null}
      </View>
    </View>
  );
}

export function AuthBotao({ titulo, onPress, carregando, testID, variante = 'primario', seta }: { titulo: string; onPress?: () => void; carregando?: boolean; testID?: string; variante?: 'primario' | 'secundario'; seta?: boolean }) {
  const t = useTheme(); const sec = variante === 'secundario';
  // No claro o botão principal usa o verde Premium; no escuro, o verde claro da marca (o Premium sumiria no fundo verde escuro).
  const fundo = sec ? t.campo : t.claro ? t.premium : t.primary; const texto = sec ? (t.claro ? t.premium : t.primary) : t.claro ? '#FFFFFF' : t.onPrimary;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ busy: !!carregando, disabled: !!carregando }} testID={testID} disabled={carregando} onPress={onPress}
      style={{ height: ALTURA, borderRadius: RAIO, backgroundColor: fundo, borderWidth: sec ? 1 : 0, borderColor: t.border, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, opacity: carregando ? 0.85 : 1, marginTop: 4 }}>
      {carregando ? <ActivityIndicator size="small" color={texto} /> : <>
        <Text style={{ color: texto, fontSize: 15, fontWeight: '600' }}>{titulo}</Text>
        {seta ? <Icone nome="ArrowRight" tamanho={17} cor={texto} /> : null}
      </>}
    </Pressable>
  );
}

export function AuthLink({ href, children, align = 'left' }: { href: any; children: React.ReactNode; align?: 'left' | 'right' | 'center' }) {
  const t = useTheme();
  return <View style={{ alignItems: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start' }}><Link href={href} accessibilityRole="link"><Text style={{ color: t.primary, fontSize: 13, fontWeight: '500' }}>{children}</Text></Link></View>;
}
export function AuthMsg({ tipo, texto }: { tipo: 'erro' | 'ok'; texto: string }) {
  const t = useTheme(); const cor = tipo === 'erro' ? t.danger : t.primary;
  // Ícone + texto: o estado não depende só da cor.
  return <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 12 }}>
    <View style={{ marginTop: 1 }}><Icone nome={tipo === 'erro' ? 'WarningCircle' : 'CheckCircle'} tamanho={17} cor={cor} /></View>
    <Text style={{ color: cor, fontSize: 13, lineHeight: 19, flex: 1 }}>{texto}</Text>
  </View>;
}

/** Divisória fina com texto opcional no meio. */
export function AuthDivisor() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border, marginTop: 20, marginBottom: 16 }} />;
}
