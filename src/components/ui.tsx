import { aplicarMascara, type Mascara } from '../lib/mascaras';
import React from 'react';
import { ActivityIndicator, Animated, Platform, Pressable, ScrollView, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { useMarca, paletaComMarca } from '../lib/marca';
import { theme } from '../lib/theme';
import { Esqueleto, useMovimentoReduzido } from './Carregamento';
import { estiloBotao, type VarianteBotao } from '../lib/estiloBotao';
import { useLayout } from '../lib/useLayout';
import { Ionicons } from '@expo/vector-icons';
import { BannerAssinatura } from './AvisoAssinatura';
import { AvisoEmail } from './AvisoEmail';
import { Icone } from './Icone';

// Guarda a rolagem da tela ativa para que fluxos (ex.: "Salvar e avançar") possam voltar ao topo.
let rolagemAtiva: any = null;
export function rolarTelaAoTopo() { try { rolagemAtiva?.scrollTo?.({ x: 0, y: 0, animated: false }); if (typeof window !== 'undefined') (window as any).scrollTo?.(0, 0); } catch { /* rolagem é opcional */ } }
export function Tela({ children, scroll = true, padding = 16, colunas = false }: { children: React.ReactNode; scroll?: boolean; padding?: number; colunas?: boolean }) {
  const t = useTheme(); const L = useLayout();
  const Wrap: any = scroll ? ScrollView : View; const pad = L.desktop ? Math.max(padding, 24) : padding;
  // No computador o conteúdo usa a largura da janela (até um limite legível); com `colunas`, os blocos fluem em grade.
  const grade: any = colunas && L.faixa !== 'mobile' && Platform.OS === 'web' ? { display: 'grid', gridTemplateColumns: `repeat(${L.colunas > 2 ? L.colunas - 1 : L.colunas}, minmax(0, 1fr))`, alignItems: 'start' } : null;
  return (
    <Wrap ref={scroll ? (r: any) => { if (r) rolagemAtiva = r; } : undefined} style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={scroll ? { padding: pad, gap: 12, maxWidth: L.larguraMax, width: '100%', alignSelf: 'center', ...(grade ?? {}) } : undefined}>
      {scroll ? <><AvisoEmail /><BannerAssinatura />{children}</> : <View style={{ flex: 1, padding: pad, gap: 12 }}><AvisoEmail /><BannerAssinatura />{children}</View>}
    </Wrap>
  );
}

export function Titulo({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.fg, fontSize: 24, fontWeight: '700', letterSpacing: -0.3 }}>{children}</Text>;
}
export function Texto({ children, muted, style, testID }: { children: React.ReactNode; muted?: boolean; style?: any; testID?: string }) {
  const t = useTheme();
  return <Text testID={testID} style={[{ color: muted ? t.muted : t.fg, fontSize: 16 }, style]}>{children}</Text>;
}

export function Botao({ titulo, onPress, variante = 'primario', carregando, desabilitado, style, testID, superficie, icone }: {
  testID?: string; titulo: string; onPress: () => void; variante?: VarianteBotao; carregando?: boolean; desabilitado?: boolean; style?: ViewStyle;
  superficie?: 'clara'; icone?: React.ComponentProps<typeof Ionicons>['name']; // 'clara': tela de fundo branco fixo (ex.: assinatura), independe do tema
}) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const m = useMarca(); const p = superficie === 'clara' ? paletaComMarca(theme.light, m, false) : t;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={titulo} accessibilityState={{ disabled: !!(carregando || desabilitado), busy: !!carregando }} disabled={carregando || desabilitado} onPress={onPress}
      style={({ pressed, hovered }: any) => { const e = estiloBotao(variante, p, { desabilitado: !!desabilitado }); return [{ minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, flexDirection: 'row', gap: 8, backgroundColor: e.bg, borderWidth: e.larguraBorda, borderColor: e.borda, opacity: pressed ? 0.8 : hovered && !desabilitado ? 0.92 : 1, transform: [{ scale: pressed && !reduzido ? 0.98 : 1 }] } as ViewStyle, Platform.OS === 'web' && !reduzido ? ({ transitionProperty: 'opacity, transform', transitionDuration: '120ms' } as any) : null, style]; }}>
      {({ pressed: _ }) => { const e = estiloBotao(variante, p, { desabilitado: !!desabilitado }); return carregando ? <ActivityIndicator color={e.fg} /> : <>{icone ? <Ionicons name={icone} size={20} color={e.fg} /> : null}<Text style={{ color: e.fg, fontSize: 15, fontWeight: '600' }}>{titulo}</Text></>; }}
    </Pressable>
  );
}

export function Campo({ rotulo, erro, secureTextEntry, mascara, onChangeText, contador, ...rest }: TextInputProps & { rotulo: string; erro?: string; mascara?: Mascara; contador?: boolean }) {
  const t = useTheme(); const [ver, setVer] = React.useState(false);
  const input = (
    <TextInput accessibilityLabel={rotulo} placeholderTextColor={t.muted} secureTextEntry={secureTextEntry && !ver} maxLength={rest.multiline ? 4000 : 300}
      style={{ minHeight: 46, borderRadius: 8, borderWidth: 1, borderColor: erro ? t.danger : t.bordaCampo, backgroundColor: t.card, color: t.fg, paddingHorizontal: 12, paddingRight: secureTextEntry ? 54 : 12, fontSize: 15 }} onChangeText={mascara && onChangeText ? (v: string) => onChangeText(aplicarMascara(mascara, v)) : onChangeText} {...rest} />
  );
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: t.fg, fontWeight: '500', fontSize: 14 }}>{rotulo}</Text>
      {secureTextEntry ? (
        <View style={{ justifyContent: 'center' }}>
          {input}
          <Pressable accessibilityRole="button" accessibilityLabel={ver ? 'Ocultar caracteres' : 'Ver caracteres'} onPress={() => setVer(!ver)} hitSlop={8}
            style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 50, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={ver ? 'eye-off-outline' : 'eye-outline'} size={24} color={t.muted} />
          </Pressable>
        </View>
      ) : input}
      {contador ? (() => { const max = rest.multiline ? 4000 : 300; const n = String(rest.value ?? '').length; return <Text accessibilityLabel={`${n} de ${max} caracteres`} testID={rest.testID ? `${rest.testID}-contador` : undefined} style={{ color: n >= max * 0.9 ? t.danger : t.muted, fontSize: 12, textAlign: 'right' }}>{n}/{max}</Text>; })() : null}
      {erro ? <Text style={{ color: t.danger }}>{erro}</Text> : null}
    </View>
  );
}

export function Cartao({ children, onPress, style, testID }: { testID?: string; children: React.ReactNode; onPress?: () => void; style?: ViewStyle }) {
  const t = useTheme();
  const base: ViewStyle = { backgroundColor: t.card, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: t.border, gap: 4 };
  return onPress ? <Pressable testID={testID} onPress={onPress} style={({ pressed }: any) => [base, style, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, Platform.OS === 'web' ? ({ transitionProperty: 'transform, opacity', transitionDuration: '120ms', transitionTimingFunction: 'ease-out' } as any) : null]}>{children}</Pressable> : <View testID={testID} style={[base, style]}>{children}</View>;
}

export function Chip({ rotulo, ativo, onPress, testID, indicador }: { rotulo: string; ativo?: boolean; onPress?: () => void; testID?: string; indicador?: 'ok' | 'vazio' }) {
  const t = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!ativo }} accessibilityLabel={rotulo} onPress={onPress} style={({ pressed }) => ({ paddingVertical: 8, paddingHorizontal: 13, minHeight: 38, justifyContent: 'center', borderRadius: 999, borderWidth: 1, opacity: pressed ? 0.8 : 1,
      borderColor: ativo ? (t.claro ? t.premium : t.primary) : t.border, backgroundColor: ativo ? (t.claro ? t.premium : t.primary) : t.card })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{indicador ? <View testID={`${testID ?? 'chip'}-${indicador}`} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: indicador === 'ok' ? '#22A559' : '#9CA3AF' }} /> : null}<Text style={{ color: ativo ? (t.claro ? '#FFFFFF' : t.onPrimary) : t.fg, fontWeight: '500' }}>{rotulo}</Text></View>
    </Pressable>
  );
}

// Carregamento interno (listas, cartões, gráficos): esqueleto. Páginas inteiras usam <TelaCarregando />.
export function Carregando({ texto: _texto }: { texto?: string }) { return <Esqueleto />; }
// Erro: visual de toast (cartão claro, faixa vermelha, ícone, "Tentar novamente" e fechar). Sem ação de nova tentativa = aviso flutuante no topo (web), que fica até fechar;
// com nova tentativa (falha de carregar) = mesmo visual fixo na página, para a tela não ficar vazia se o aviso fosse fechado.
export function Erro({ mensagem, onTentar }: { mensagem: string; onTentar?: () => void }) {
  const t = useTheme(); const [visivel, setVisivel] = React.useState(true);
  React.useEffect(() => { setVisivel(true); }, [mensagem]);
  if (!visivel) return null;
  const flutuante = Platform.OS === 'web' && !onTentar ? ({ position: 'fixed', left: 16, right: 16, top: 'calc(env(safe-area-inset-top, 0px) + 12px)', maxWidth: 480, alignSelf: 'center', zIndex: 60, boxShadow: '0 8px 24px rgba(0,0,0,0.28)' } as any) : null;
  return (
    <View accessibilityRole="alert" style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, borderLeftWidth: 4, borderLeftColor: t.danger }, flutuante]}>
      <Icone nome="WarningCircle" tamanho={22} cor={t.danger} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.fg, fontWeight: '600', fontSize: 15 }}>{mensagem}</Text>
        {onTentar ? <Text style={{ color: t.muted, fontSize: 13 }}>Tente novamente em instantes.</Text> : null}
        {onTentar ? <Pressable testID="tentar-novamente" accessibilityRole="button" accessibilityLabel="Tentar novamente" onPress={onTentar} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' }}><Text style={{ color: t.claro ? '#166534' : t.primary, fontWeight: '600', fontSize: 14 }}>Tentar novamente</Text></Pressable> : null}
      </View>
      {!onTentar ? <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={() => setVisivel(false)} hitSlop={10}><Icone nome="X" tamanho={18} cor={t.muted} /></Pressable> : null}
    </View>
  );
}
export function EstadoVazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ padding: 24, alignItems: 'center', gap: 8 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="file-tray-outline" size={26} color={t.muted} /></View>
      <Titulo>{titulo}</Titulo>{texto ? <Texto muted style={{ textAlign: 'center' }}>{texto}</Texto> : null}{acao}
    </View>
  );
}
// Confirmação discreta (toast): no navegador aparece no topo, sobre o conteúdo, e some sozinha em 3 s (toque para fechar); no celular nativo fica na tela, sem bloquear nada.
export function Sucesso({ mensagem }: { mensagem: string }) {
  const t = useTheme(); const reduzido = useMovimentoReduzido(); const [visivel, setVisivel] = React.useState(true); const op = React.useRef(new Animated.Value(reduzido ? 1 : 0)).current;
  React.useEffect(() => { setVisivel(true); if (!reduzido) Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start(); if (Platform.OS !== 'web') return; const h = setTimeout(() => setVisivel(false), 3000); return () => clearTimeout(h); }, [mensagem, reduzido, op]);
  if (!visivel) return null;
  const web = Platform.OS === 'web';
  const flutuante = web ? ({ position: 'fixed', left: 16, right: 16, top: 'calc(env(safe-area-inset-top, 0px) + 12px)', maxWidth: 480, alignSelf: 'center', zIndex: 60, boxShadow: '0 8px 24px rgba(0,0,0,0.28)' } as any) : null;
  return (
    <Animated.View accessibilityRole="alert" style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: t.claro ? t.premium : '#1F3A2A', borderWidth: t.claro ? 0 : 1, borderColor: '#2C4636', opacity: op, transform: [{ translateY: op.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }, flutuante]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Fechar aviso" onPress={() => setVisivel(false)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        <Icone nome="CheckCircle" tamanho={22} cor="#4ADE80" ativo />
        <Text style={{ color: '#FFFFFF', fontWeight: '500', fontSize: 15, flex: 1 }}>{mensagem}</Text>
      </Pressable>
    </Animated.View>);
}

import { router } from 'expo-router';
// Título de seção para agrupar campos relacionados nos formulários.
export function Secao({ titulo }: { titulo: string }) {
  const t = useTheme();
  return <Text accessibilityRole="header" style={[{ color: t.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 6 }, Platform.OS === 'web' ? ({ gridColumn: '1 / -1' } as any) : null]}>{titulo}</Text>;
}

export function Cabecalho({ titulo, voltar = true, direita, compacto }: { titulo: string; voltar?: boolean; direita?: React.ReactNode; compacto?: boolean }) {
  const t = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: compacto ? 0 : 4 }, Platform.OS === 'web' ? ({ gridColumn: '1 / -1' } as any) : null]}>
      {voltar ? <Pressable accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}><Text style={{ color: t.primary, fontSize: 28, fontWeight: '700' }}>‹</Text></Pressable> : null}
      <Text style={{ color: t.fg, fontSize: compacto ? 19 : 22, fontWeight: '800', flex: 1 }}>{titulo}</Text>
      {direita}
    </View>
  );
}

// Grade responsiva: no web usa CSS Grid com colunas automáticas (mín. `min` px); no celular nativo, empilha.
export function Grade({ children, min = 260, gap = 12, style }: { children: React.ReactNode; min?: number; gap?: number; style?: ViewStyle }) {
  if (Platform.OS === 'web') return <View style={[{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))`, gap, alignItems: 'stretch' } as any, style]}>{children}</View>;
  return <View style={[{ gap }, style]}>{children}</View>;
}
