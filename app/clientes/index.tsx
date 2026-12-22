import React, { useState } from 'react';
import { router } from 'expo-router';
import { Linking } from 'react-native';
import { useClientes } from '../../src/lib/queries/clientes';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Botao, Cabecalho, Campo, Cartao, Carregando, EstadoVazio, Erro, Tela, Texto } from '../../src/components/ui';

export default function Clientes() {
  const [busca, setBusca] = useState('');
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
          <Cartao key={c.id} onPress={() => router.push(`/clientes/${c.id}`)}>
            <Texto style={{ fontWeight: '700' }}>{c.nome}</Texto>
            <Texto muted>{c.whatsapp ?? c.telefone ?? 'Sem WhatsApp'}{(c.contatos ?? []).length ? ` · +${c.contatos.length} contato(s)` : ''}</Texto>
            {c.whatsapp ? <Botao titulo="WhatsApp" variante="secundario" onPress={() => Linking.openURL(whatsappLink(c.whatsapp!))} style={{ minHeight: 40, marginTop: 6 }} /> : null}
          </Cartao>))}
    </Tela>
  );
}
