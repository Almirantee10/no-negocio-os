import React, { useState } from 'react';
import { router } from 'expo-router';
import { useEquipamentos } from '../../src/lib/queries/clientes';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { Cabecalho, Campo, Carregando, EstadoVazio, Erro, Tela, Texto } from '../../src/components/ui';

const rotulo = (e: any) => [e.nome, e.marca, e.modelo].filter(Boolean).join(' ');
export default function Equipamentos() {
  const t = useTheme();
  const [busca, setBusca] = useState(''); const L = useLayout();
  const { data, isLoading, error, refetch } = useEquipamentos(busca);
  return (
    <Tela>
      <Cabecalho titulo="Equipamentos" />
      <Campo rotulo="Buscar por nome, marca ou modelo" value={busca} onChangeText={setBusca} testID="busca-equipamento" />
      <Texto muted>Para cadastrar um equipamento, abra o cliente.</Texto>
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar os equipamentos." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Nenhum equipamento" texto={busca ? 'Nada encontrado para esta busca.' : 'Os equipamentos cadastrados nos clientes aparecem aqui.'} /> :
        L.desktop ? <Tabela testID="tabela-equipamentos" linhas={data} onAbrir={(e: any) => router.push(`/clientes/${e.cliente_id}`)} rotuloAbrir="Abrir cliente" ordemInicial={{ coluna: 'nome' }} colunas={[
          { id: 'nome', titulo: 'Equipamento', flex: 3, render: (e: any) => e.nome, valor: (e: any) => e.nome },
          { id: 'marca', titulo: 'Marca / modelo', flex: 2, render: (e: any) => [e.marca, e.modelo].filter(Boolean).join(' ') || '—', valor: (e: any) => e.marca },
          { id: 'cliente', titulo: 'Cliente', flex: 2, render: (e: any) => e.clientes?.nome ?? '—', valor: (e: any) => e.clientes?.nome },
        ]} /> :
        data.map((e: any) => (
          <Pressable key={e.id} testID={`equip-card-${e.id}`} accessibilityRole="button" onPress={() => router.push(`/clientes/${e.cliente_id}`)}
            style={({ pressed }: any) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.bg === '#FFFFFF' ? '#FFFFFF' : t.card, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 12, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.99 : 1 }], shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#0284C7' + (t.bg === '#FFFFFF' ? '1A' : '33'), alignItems: 'center', justifyContent: 'center' }}><Ionicons name="hardware-chip-outline" size={22} color="#0284C7" /></View>
            <View style={{ flex: 1 }}><Texto style={{ fontWeight: '800', fontSize: 16 }}>{rotulo(e)}</Texto><Texto muted style={{ fontSize: 13 }}>Cliente: {e.clientes?.nome ?? '—'}</Texto></View>
            <Ionicons name="chevron-forward" size={20} color={t.muted} />
          </Pressable>))}
    </Tela>
  );
}
