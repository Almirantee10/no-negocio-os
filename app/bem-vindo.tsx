import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Link, router } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../src/lib/useTheme';
import { SOLUCOES } from '../src/lib/solucoes';
import { MARCA } from '../src/lib/theme';
import { Logo } from '../src/components/Logo';
import { usePlanosPublicos } from '../src/components/PlanosCards';
import { formatBRL } from '../src/lib/money';
import { Tela, Texto } from '../src/components/ui';

// Página inicial do site (visitante sem login), layout compacto: 4 modalidades (grade 2x2 / 4 em linha no computador),
// planos lado a lado e botão "Contratar agora" por plano. Preços e limites vêm do banco (planos_publicos).
export default function BemVindo() {
  const t = useTheme(); const { width } = useWindowDimensions(); const q = usePlanosPublicos();
  const [sel, setSel] = useState<string>(SOLUCOES.find((s) => s.disponivel)?.id ?? 'agro');
  const larga = width >= 900; const estreita = width < 340; const segmento = SOLUCOES.find((s) => s.id === sel)?.tipo ?? null;
  const contratar = (plano: string) => router.push(`/contratar?plano=${plano}${segmento ? `&segmento=${segmento}` : ''}` as any);
  const planos = [...(q.data ?? [])].sort((x, y) => (x.codigo === 'master' ? 1 : 0) - (y.codigo === 'master' ? 1 : 0)); // PRO à esquerda, MASTER à direita
  return (
    <Tela>
      <View style={{ width: '100%', maxWidth: 980, alignSelf: 'center', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
          <View style={{ flex: 1 }}><Logo variante="horizontal" largura={150} testID="logo-site" /></View>
          <Link href="/(auth)/entrar" asChild><Pressable accessibilityRole="button" accessibilityLabel="Entrar" testID="ir-entrar" style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: t.border }}><Text style={{ color: t.fg, fontWeight: '700' }}>Entrar</Text></Pressable></Link>
        </View>
        <View style={{ gap: 2, marginTop: 4 }}>
          <Text style={{ color: t.fg, fontSize: larga ? 30 : 22, fontWeight: '800', lineHeight: larga ? 36 : 28 }} accessibilityRole="header">{MARCA.slogan}</Text>
          <Texto muted style={{ fontSize: 14 }}>Escolha a solução ideal para o seu negócio.</Texto>
        </View>
        <View testID="modalidades" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {SOLUCOES.map((s) => {
            const ativo = sel === s.id && s.disponivel;
            return (
              <Pressable key={s.id} testID={`solucao-${s.id}`} disabled={!s.disponivel} accessibilityRole="radio" accessibilityState={{ selected: ativo, disabled: !s.disponivel }} accessibilityLabel={`${s.nome}${s.disponivel ? '' : ', em breve'}`} onPress={() => setSel(s.id)}
                style={{ flexBasis: larga ? '23%' : estreita ? '100%' : '47%', flexGrow: 1, borderRadius: 14, borderWidth: ativo ? 2 : 1, borderColor: ativo ? t.primary : t.border, backgroundColor: ativo ? t.primary + '1A' : t.card, padding: 12, gap: 6, opacity: s.disponivel ? 1 : 0.6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: s.disponivel ? t.primary + '22' : t.border }}><MaterialCommunityIcons name={s.icone as any} size={22} color={s.disponivel ? t.primary : t.muted} /></View>
                  {ativo ? <Ionicons name="checkmark-circle" size={22} color={t.primary} testID={`marca-${s.id}`} /> : s.disponivel ? <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: t.border }} /> : null}
                </View>
                <Text style={{ color: t.fg, fontSize: 15, fontWeight: '800' }}>{s.nome}</Text>
                {s.disponivel ? <Text style={{ color: t.muted, fontSize: 12.5 }}>{s.curta}</Text> : <View testID="em-breve" accessibilityRole="text" style={{ alignSelf: 'flex-start', backgroundColor: t.border, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ color: t.muted, fontSize: 12, fontWeight: '800' }}>Em breve</Text></View>}
              </Pressable>);
          })}
        </View>
        <View style={{ height: 1, backgroundColor: t.border, marginVertical: 2 }} />
        <View style={{ gap: 2, alignItems: 'center' }}><Text style={{ color: t.fg, fontSize: larga ? 24 : 20, fontWeight: '800' }} accessibilityRole="header">Escolha seu plano</Text><Texto muted style={{ fontSize: 13 }}>Mais controle para o seu negócio.</Texto></View>
        {q.isLoading ? null : !planos.length ? <Texto muted>Não foi possível carregar os planos. Atualize a página.</Texto> : (
          <View testID="planos-cards" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
            {planos.map((p) => { const master = p.codigo === 'master'; return (
              <View key={p.codigo} testID={`plano-${p.codigo}`} style={{ flexBasis: estreita ? '100%' : '47%', flexGrow: 1, borderRadius: 14, borderWidth: master ? 2 : 1, borderColor: master ? t.primary : t.border, backgroundColor: t.card, padding: 12, gap: 8 }}>
                <Text style={{ color: master ? t.primary : t.fg, fontSize: 18, fontWeight: '800' }}>{master ? 'MASTER' : 'PRO'}</Text>
                <View><Text testID={`plano-preco-${p.codigo}`} style={{ color: t.primary, fontSize: 24, fontWeight: '800' }}>{formatBRL(p.preco_mensal)}</Text><Text style={{ color: t.muted, fontSize: 12.5 }}>por mês</Text></View>
                <View style={{ height: 1, backgroundColor: t.border }} />
                <View style={{ gap: 6, flex: 1 }}>{p.recursos.map((r) => <View key={r} style={{ flexDirection: 'row', gap: 6 }}><Ionicons name="checkmark" size={15} color={t.primary} style={{ marginTop: 1 }} /><Text style={{ color: t.fg, flex: 1, fontSize: 13.5 }}>{r}</Text></View>)}</View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Contratar agora: plano ${master ? 'MASTER' : 'PRO'}`} testID={`contratar-${p.codigo}`} onPress={() => contratar(p.codigo)} style={{ marginTop: 4, minHeight: 46, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 }}><Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 14 }}>Contratar agora</Text></Pressable>
              </View>); })}
          </View>)}
        <Texto muted style={{ fontSize: 12.5, textAlign: 'center' }}>Você pode mudar o segmento depois, em Meu negócio. A cobrança é só a assinatura da plataforma: não cobramos taxas sobre os seus serviços.</Texto>
      </View>
    </Tela>
  );
}
