import React, { useState } from 'react';
import { router } from 'expo-router';
import { Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { useClientes } from '../../src/lib/queries/clientes';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Botao, Cabecalho, Campo, Carregando, EstadoVazio, Erro, Tela, Texto } from '../../src/components/ui';

export default function Clientes() {
  const [busca, setBusca] = useState(''); const t = useTheme();
  const { data, isLoading, error, refetch } = useClientes(busca); const L = useLayout();
  return (
    <Tela>
      <Cabecalho titulo="Clientes" />
      <Campo rotulo="Buscar por nome" value={busca} onChangeText={setBusca} />
      <Botao titulo="+ Novo cliente" onPress={() => router.push('/clientes/novo')} />
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar os clientes." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Nenhum cliente" texto={busca ? 'Nada encontrado para esta busca.' : 'Cadastre seu primeiro cliente para começar.'} /> :
        L.desktop ? <Tabela testID="tabela-clientes" linhas={data as any[]} onAbrir={(c: any) => router.push(`/clientes/${c.id}`)} painel={(c: any) => (
          <>
            <Texto style={{ fontWeight: '800', fontSize: 18 }}>{c.nome}</Texto>
            <Texto muted>{c.whatsapp ?? c.telefone ?? 'Sem WhatsApp'}</Texto>
            {(c.contatos ?? []).length ? <Texto muted>+{c.contatos.length} contato(s)</Texto> : null}
            {c.whatsapp ? <Botao titulo="WhatsApp" variante="secundario" onPress={() => Linking.openURL(whatsappLink(c.whatsapp!))} /> : null}
          </>)} rotuloAbrir="Abrir cliente" ordemInicial={{ coluna: 'nome' }} colunas={[
          { id: 'nome', titulo: 'Nome', flex: 3, render: (c: any) => c.nome, valor: (c: any) => c.nome },
          { id: 'contato', titulo: 'WhatsApp / telefone', flex: 2, render: (c: any) => c.whatsapp ?? c.telefone ?? '—', valor: (c: any) => c.whatsapp ?? c.telefone },
          { id: 'extras', titulo: 'Contatos extras', flex: 1, render: (c: any) => String((c.contatos ?? []).length) },
        ]} /> :
        data.map((c) => (
          <Pressable key={c.id} testID={`cliente-card-${c.id}`} accessibilityRole="button" onPress={() => router.push(`/clientes/${c.id}`)}
            style={({ pressed }: any) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.bg === '#FFFFFF' ? '#FFFFFF' : t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 12, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.99 : 1 }], shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#9333EA' + (t.bg === '#FFFFFF' ? '1A' : '33'), alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#9333EA', fontWeight: '800', fontSize: 18 }}>{(c.nome ?? '?').trim().charAt(0).toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Texto style={{ fontWeight: '800', fontSize: 16 }}>{c.nome}</Texto>
              <Texto muted style={{ fontSize: 13 }}>{c.whatsapp ?? c.telefone ?? 'Sem WhatsApp'}{(c.contatos ?? []).length ? ` · +${c.contatos.length} contato(s)` : ''}</Texto>
            </View>
            {c.whatsapp ? <Pressable accessibilityRole="button" accessibilityLabel={`WhatsApp de ${c.nome}`} testID={`cliente-wa-${c.id}`} onPress={() => Linking.openURL(whatsappLink(c.whatsapp!))} hitSlop={8} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#16A34A' + '1F', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="logo-whatsapp" size={20} color="#16A34A" /></Pressable> : null}
            <Ionicons name="chevron-forward" size={20} color={t.muted} />
          </Pressable>))}
    </Tela>
  );
}
