import React, { useState } from 'react';
import { View } from 'react-native';
import { useClientes, type Cliente } from '../lib/queries/clientes';
import { FormCliente } from './FormCliente';
import { Botao, Campo, Cartao, Carregando, Texto } from './ui';

export function CampoCliente({ valor, onChange }: { valor: { id: string; nome: string } | null; onChange: (c: { id: string; nome: string } | null) => void }) {
  const [busca, setBusca] = useState(''); const [novo, setNovo] = useState(false);
  const { data, isLoading } = useClientes(busca);
  if (valor) return <Cartao><Texto muted>Cliente</Texto><Texto style={{ fontWeight: '700' }}>{valor.nome}</Texto><Botao titulo="Trocar cliente" variante="secundario" onPress={() => onChange(null)} style={{ minHeight: 40 }} /></Cartao>;
  if (novo) return <Cartao><Texto style={{ fontWeight: '700' }}>Novo cliente</Texto><FormCliente aoSalvar={(id) => { onChange({ id, nome: 'Cliente novo' }); setNovo(false); }} /><Botao titulo="Cancelar" variante="secundario" onPress={() => setNovo(false)} /></Cartao>;
  return (
    <View style={{ gap: 8 }}>
      <Campo rotulo="Cliente *" placeholder="Digite o nome para buscar" value={busca} onChangeText={setBusca} testID="busca-cliente" />
      {isLoading ? <Carregando /> : (data ?? []).slice(0, 6).map((c: Cliente) => (
        <Cartao key={c.id} onPress={() => onChange({ id: c.id, nome: c.nome })}><Texto style={{ fontWeight: '700' }}>{c.nome}</Texto><Texto muted>{c.whatsapp ?? c.telefone ?? ''}</Texto></Cartao>))}
      <Botao titulo="+ Cadastrar novo cliente" variante="secundario" onPress={() => setNovo(true)} />
    </View>
  );
}
