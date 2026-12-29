import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { ETAPAS, etapaDe, relativo, rotuloStatus, TOM_STATUS, type Linha } from '../../src/lib/admin';
import { useAdminAcao, useAdminLinhas } from '../../src/lib/queries/admin';
import { BotaoMini, Estado, Janela, Pagina, Retorno, Selo, fData, useCoresTom } from '../../src/components/admin/ui';

// Quadro comercial: organiza o relacionamento. Mover um cartão NÃO altera cobrança nem libera acesso.
export default function Comercial() {
  const t = useTheme(); const cor = useCoresTom(); const q = useAdminLinhas(); const mover = useAdminAcao('admin_crm_salvar'); const [sel, setSel] = useState<Linha | null>(null); const [msg, setMsg] = useState<any>(null);
  const rows = q.data ?? [];
  const mudar = async (etapa: string) => { if (!sel) return; setMsg(null); try { await mover.mutateAsync({ p_empresa: sel.id, p: { etapa } } as any); setSel(null); } catch (e: any) { setMsg({ erro: e.message }); } };
  return (
    <Pagina titulo="Comercial" sub="Acompanhe cada cliente do cadastro até a contratação. Mover entre etapas só organiza o contato: não muda cobrança nem acesso.">
      <Retorno msg={msg} />
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
          {ETAPAS.map((e) => { const itens = rows.filter((l) => etapaDe(l) === e.id); return (
            <View key={e.id} testID={`etapa-${e.id}`} style={{ width: 270, borderWidth: 1, borderColor: t.border, borderRadius: 14, backgroundColor: t.card, padding: 10, gap: 8, alignSelf: 'flex-start' }}>
              <View style={{ flexDirection: 'row' }}><Text style={{ color: t.fg, fontWeight: '800', flex: 1 }}>{e.rotulo}</Text><Text style={{ color: t.muted, fontWeight: '700' }}>{itens.length}</Text></View>
              {itens.length === 0 ? <Text style={{ color: t.muted, fontSize: 13 }}>Ninguém nesta etapa.</Text> : itens.map((l) => { const r = relativo(l); return (
                <Pressable key={l.id} testID={`cartao-${l.id}`} accessibilityRole="button" onPress={() => router.push(`/admin/empresa/${l.id}` as any)} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 10, padding: 10, backgroundColor: t.card, gap: 4 }}>
                  <Text style={{ color: t.fg, fontWeight: '700' }} numberOfLines={1}>{l.nome}</Text><Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>{l.proprietario ?? ''} · {l.whatsapp ?? l.telefone ?? 'sem telefone'}</Text>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}><Selo texto={rotuloStatus(l.status)} tom={TOM_STATUS[l.status] ?? 'neutro'} /><Text style={{ color: cor(r.tom), fontSize: 12, fontWeight: '700' }}>{r.texto}</Text></View>
                  {l.proximo_contato ? <Text style={{ color: t.muted, fontSize: 12 }}>Próximo contato: {fData(l.proximo_contato)}</Text> : null}
                  <BotaoMini titulo="Mover" icone="swap-horizontal" onPress={() => setSel(l)} testID={`mover-${l.id}`} /></Pressable>); })}
            </View>); })}
        </ScrollView>
      </Estado>
      <Janela titulo={`Mover ${sel?.nome ?? ''}`} aberto={!!sel} onFechar={() => setSel(null)}>
        <View style={{ gap: 6 }}>{ETAPAS.map((e) => <BotaoMini key={e.id} titulo={e.rotulo} ativo={sel ? etapaDe(sel) === e.id : false} onPress={() => mudar(e.id)} testID={`para-${e.id}`} />)}</View></Janela>
    </Pagina>
  );
}
