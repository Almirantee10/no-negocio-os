import React, { useState } from 'react';
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { useClientes } from '../../src/lib/queries/clientes';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { Botao, Cabecalho, Campo, Cartao, Carregando, EstadoVazio, Erro, Tela, Texto } from '../../src/components/ui';

export default function Clientes() {
  const [busca, setBusca] = useState('');
  const { data, isLoading, error, refetch } = useClientes(busca);
  return (
    <Tela>
      <Cabecalho titulo="Clientes" />
      <Campo rotulo="Buscar por nome" value={busca} onChangeText={setBusca} />
      <Botao titulo="+ Novo cliente" onPress={() => router.push('/clientes/novo')} />
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar os clientes." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Nenhum cliente" texto={busca ? 'Nada encontrado para esta busca.' : 'Cadastre seu primeiro cliente para começar.'} /> :
        data.map((c) => (
          <Cartao key={c.id} onPress={() => router.push(`/clientes/${c.id}`)}>
            <Texto style={{ fontWeight: '700' }}>{c.nome}</Texto>
            <Texto muted>{c.whatsapp ?? c.telefone ?? 'Sem WhatsApp'}{(c.contatos ?? []).length ? ` · +${c.contatos.length} contato(s)` : ''}</Texto>
            {c.whatsapp ? <Botao titulo="WhatsApp" variante="secundario" onPress={() => Linking.openURL(whatsappLink(c.whatsapp!))} style={{ minHeight: 40, marginTop: 6 }} /> : null}
          </Cartao>))}
    </Tela>
  );
}
