import { MENU } from '../lib/menuCores';
import { Logo } from './Logo';
import React, { useEffect, useRef, useState } from 'react';
import { SeletorTema } from './SeletorTema';
import { Animated, Dimensions, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { Icone } from './Icone';
import { iconeDoMenu } from '../lib/iconesMenu';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSessao } from '../lib/queries/sessao';
import { useMenu } from '../lib/useMenu';
import { itemAtivo } from '../lib/navegacao';

// Menu lateral (gaveta) aberto pelo botão "Mais": agrupa só destinos que existem de verdade e respeita permissões.
export function MenuLateral({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const ins = useSafeAreaInsets(); const { empresa, sair } = useSessao(); const { grupos } = useMenu(); const pathname = usePathname(); const params = useGlobalSearchParams();
  const largura = Math.min(340, Dimensions.get('window').width * 0.86); const x = useRef(new Animated.Value(-largura)).current;
  // Gaveta sempre escura (nos dois temas). Só "Operacional" começa aberta; a categoria do item atual também abre.
  const [abertas, setAbertas] = useState<string[]>(['Operacional']);
  const ativaCat = grupos.find((g) => g.itens.some((i) => itemAtivo(i, pathname, params as any)))?.categoria;
  useEffect(() => { if (aberto && ativaCat) setAbertas((l) => (l.includes(ativaCat) ? l : [...l, ativaCat])); }, [aberto, ativaCat]);
  useEffect(() => { if (aberto) Animated.timing(x, { toValue: 0, duration: 220, useNativeDriver: true }).start(); else x.setValue(-largura); }, [aberto, largura, x]);
  const ir = (r: string) => { onFechar(); setTimeout(() => router.push(r as any), 60); };
  const alterna = (c: string) => setAbertas((l) => (l.includes(c) ? l.filter((y) => y !== c) : [...l, c]));
  return (
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={onFechar} statusBarTranslucent>
      <View style={{ flex: 1, flexDirection: 'row' }} testID="menu-lateral">
        <Animated.View style={{ width: largura, marginLeft: 10, marginTop: ins.top + 8, marginBottom: ins.bottom + 10, backgroundColor: MENU.fundo, borderWidth: 1, borderColor: MENU.linha, borderRadius: 22, paddingTop: 16, overflow: 'hidden', transform: [{ translateX: x }] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, paddingBottom: 14, gap: 12, borderBottomWidth: 1, borderBottomColor: MENU.linha }}>
            <Logo variante="icone" largura={44} />
            <View style={{ flex: 1 }}><Text style={{ color: MENU.texto, fontWeight: '600', fontSize: 16 }}>NO NEGÓCIO O.S.</Text><Text numberOfLines={1} style={{ color: MENU.suave, fontSize: 13 }}>{empresa?.nome}</Text></View>
            <Pressable testID="fechar-menu" accessibilityRole="button" accessibilityLabel="Fechar menu" onPress={onFechar} hitSlop={10}><Icone nome="X" tamanho={22} cor={MENU.suave} /></Pressable>
          </View>
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 16 }}>
            {grupos.map((g) => { const aberta = abertas.includes(g.categoria); return (
              <View key={g.categoria} style={{ marginTop: 4 }} testID={`grupo-${g.categoria}`}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberta }} accessibilityLabel={`${aberta ? 'Recolher' : 'Expandir'} ${g.categoria}`} testID={`alternar-${g.categoria}`} onPress={() => alterna(g.categoria)}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, paddingHorizontal: 10, marginTop: 6 }}>
                  <Text style={{ color: MENU.suave, fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' }}>{g.categoria}</Text>
                  <Icone nome={aberta ? 'CaretUp' : 'CaretDown'} tamanho={14} cor={MENU.suave} />
                </Pressable>
                {aberta ? g.itens.filter((i) => i.acao !== 'sair').map((i) => { const ativo = itemAtivo(i, pathname, params as any); const sai = i.acao === 'sair'; const cor = ativo ? MENU.verde : sai ? MENU.perigo : MENU.texto; return (
                  <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={i.nome} testID={`menu-${i.id}`} onPress={() => { if (sai) { onFechar(); void sair(); } else if (i.rota) ir(i.rota); }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 10, minHeight: 44, borderRadius: 12, backgroundColor: ativo ? MENU.sel : 'transparent' }}>
                    <Icone nome={iconeDoMenu(i.id)} tamanho={22} cor={cor} ativo={ativo} />
                    <Text style={{ flex: 1, color: cor, fontSize: 15.5, fontWeight: ativo ? '600' : '400' }}>{i.nome}</Text>
                    {ativo ? <View style={{ width: 3, height: 20, borderRadius: 2, backgroundColor: MENU.verde }} /> : null}
                  </Pressable>); }) : null}
              </View>); })}
            <View style={{ paddingHorizontal: 4, paddingTop: 14 }}><SeletorTema sobreMenu /></View>
          </ScrollView>
          <Pressable accessibilityRole="button" accessibilityLabel="Sair" testID="menu-sair" onPress={() => { onFechar(); void sair(); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 10, marginBottom: 12, paddingHorizontal: 10, minHeight: 44, borderRadius: 12, borderTopWidth: 1, borderTopColor: MENU.linha }}>
            <Icone nome="SignOut" tamanho={22} cor={MENU.perigo} /><Text style={{ color: MENU.perigo, fontSize: 15.5 }}>Sair</Text>
          </Pressable>
        </Animated.View>
        <Pressable testID="fundo-menu" accessibilityLabel="Fechar menu" onPress={onFechar} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} />
      </View>
    </Modal>
  );
}
