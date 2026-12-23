import { PlanosCards } from '../src/components/PlanosCards';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Link, router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../src/lib/useTheme';
import { SOLUCOES, rotaCadastro } from '../src/lib/solucoes';
import { MARCA } from '../src/lib/theme';
import { Logo } from '../src/components/Logo';
import { Grade, Tela, Texto } from '../src/components/ui';

// Página inicial do site (visitante sem login): escolha da solução e direcionamento ao cadastro do segmento.
export default function BemVindo() {
  const t = useTheme();
  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
        <View style={{ flex: 1 }}><Logo variante="horizontal" largura={190} testID="logo-site" /></View>
        <Link href="/(auth)/entrar" asChild><Pressable accessibilityRole="button" accessibilityLabel="Entrar" testID="ir-entrar" style={{ paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: t.border }}><Text style={{ color: t.fg, fontWeight: '700' }}>Entrar</Text></Pressable></Link>
      </View>
      <View style={{ gap: 6, marginTop: 18 }}>
        <Text style={{ color: t.fg, fontSize: 30, fontWeight: '800' }} accessibilityRole="header">{MARCA.slogan}</Text>
        <Texto muted>Escolha a solução desenvolvida para o seu negócio. 7 dias grátis, sem cartão.</Texto>
      </View>
      <Grade min={250} gap={14} style={{ marginTop: 8 }}>
        {SOLUCOES.map((s) => (
          <View key={s.id} testID={`solucao-${s.id}`} style={{ borderRadius: 18, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, padding: 16, gap: 10, minHeight: 280, opacity: s.disponivel ? 1 : 0.85 }}>
            <View style={{ width: 56, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: s.disponivel ? t.primary + '22' : t.border }}>
              <MaterialCommunityIcons name={s.icone as any} size={32} color={s.disponivel ? t.primary : t.muted} />
            </View>
            <Text style={{ color: t.fg, fontSize: 20, fontWeight: '800' }}>{s.titulo}</Text>
            <Text style={{ color: t.muted, fontSize: 14, flex: 1 }}>{s.descricao}</Text>
            {s.disponivel
              ? <Pressable accessibilityRole="button" accessibilityLabel={`Começar agora: ${s.titulo}`} testID={`comecar-${s.id}`} onPress={() => router.push(rotaCadastro(s) as any)} style={{ minHeight: 52, borderRadius: 12, backgroundColor: t.primary, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 16 }}>Começar agora</Text><Text style={{ color: t.onPrimary, fontSize: 18 }}>→</Text></Pressable>
              : <View accessibilityRole="text" testID="em-breve" style={{ minHeight: 52, borderRadius: 12, backgroundColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.muted, fontWeight: '800', fontSize: 16 }}>Em breve</Text></View>}
          </View>))}
      </Grade>
      <View style={{ gap: 6, marginTop: 14 }}><Text style={{ color: t.fg, fontSize: 22, fontWeight: '800' }} accessibilityRole="header">Planos</Text><Texto muted>As mesmas funcionalidades nos dois planos. Muda só a capacidade de usuários e de fotos por O.S.</Texto></View>
      <PlanosCards />
      <Texto muted>Você pode mudar o segmento depois, em Meu negócio. A cobrança é só a assinatura da plataforma: não cobramos taxas sobre os seus serviços.</Texto>
    </Tela>
  );
}
