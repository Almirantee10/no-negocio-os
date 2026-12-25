import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { useClientes } from '../../src/lib/queries/clientes';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Botao, Cabecalho, Campo, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { MenuAcoes } from '../../src/components/MenuAcoes';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { BotaoCartao, BotaoMais, CartaoPadrao, casa, useLimite } from '../../src/components/ListaPadrao';

export default function Clientes() {
  const [busca, setBusca] = useState(''); const t = useTheme();
  const { data, isLoading, error, refetch } = useClientes(''); const L = useLayout();
  const [ordem, setOrdem] = useState('az');
  const todos = data ?? [];
  const filtrados = useMemo(() => { const l = todos.filter((c: any) => !busca.trim() || casa(busca, [c.nome, c.telefone, c.whatsapp, c.email, c.doc, c.contato])); return [...l].sort((a: any, b: any) => (ordem === 'za' ? -1 : 1) * String(a.nome).localeCompare(String(b.nome), 'pt-BR')); }, [todos, busca, ordem]);
  const { limite, mais } = useLimite([busca, ordem]); const pagina = filtrados.slice(0, limite);
  return (
    <Tela>
      <Cabecalho titulo="Clientes" />
      <Campo rotulo="Buscar: nome, telefone, e-mail ou documento" value={busca} onChangeText={setBusca} testID="busca-cliente" />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1, maxWidth: 260 }}><Seletor rotulo="Ordenar" opcoes={[{ id: 'az', rotulo: 'Nome (A–Z)' }, { id: 'za', rotulo: 'Nome (Z–A)' }]} valor={ordem} onChange={(v) => setOrdem((v as string) || 'az')} testID="cli-ordem" /></View>
        <Texto muted style={{ paddingBottom: 14 }}>{filtrados.length} cliente{filtrados.length === 1 ? '' : 's'}</Texto>
      </View>
      <Botao titulo="+ Novo cliente" onPress={() => router.push('/clientes/novo')} />
      {isLoading ? <EsqueletoCartoesOs /> : error && !data ? <EstadoLista testID="cli-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => refetch()} /> :
        !todos.length ? <EstadoLista testID="cli-vazio" icone="people-outline" titulo="Nenhum cliente cadastrado" texto="Cadastre seu primeiro cliente para começar." acao="Novo cliente" onAcao={() => router.push('/clientes/novo')} /> :
        !filtrados.length ? <EstadoLista testID="cli-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa." acao="Limpar filtros" onAcao={() => setBusca('')} /> :
        L.desktop ? <Tabela testID="tabela-clientes" linhas={filtrados as any[]} onAbrir={(c: any) => router.push(`/clientes/${c.id}`)} painel={(c: any) => (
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
        <>
          {pagina.map((c: any) => {
            const abrir = () => router.push(`/clientes/${c.id}`); const fone = c.whatsapp ?? c.telefone;
            return (
              <CartaoPadrao key={c.id} testID={`cliente-card-${c.id}`} onPress={abrir}
                topoEsq={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 13 }}>{String(c.nome ?? '?').trim().split(/\s+/).slice(0, 2).map((p: string) => p[0]!.toUpperCase()).join('')}</Text></View></View>}
                menu={<MenuAcoes itens={[
                  { rotulo: 'Visualizar cadastro', onPress: abrir },
                  { rotulo: 'Criar nova O.S.', onPress: () => router.push(`/os/nova?cliente=${c.id}` as any) },
                  { rotulo: 'Criar orçamento', onPress: () => router.push(`/orcamentos/novo?cliente=${c.id}` as any) },
                  ...(c.whatsapp ? [{ rotulo: 'Falar no WhatsApp', onPress: () => { void Linking.openURL(whatsappLink(c.whatsapp)); } }] : []),
                ]} />}
                titulo={c.nome}
                campos={[{ rotulo: 'Telefone / WhatsApp', valor: fone }, { rotulo: 'E-mail', valor: c.email }, { rotulo: 'Contatos extras', valor: (c.contatos ?? []).length ? String(c.contatos.length) : null }]}
                rodapeEsq={<BotaoCartao principal testID={`cliente-abrir-${c.id}`} rotulo="Detalhes" icone="person-outline" onPress={abrir} />}
                rodapeDir={c.whatsapp ? <BotaoCartao testID={`cliente-wa-${c.id}`} rotulo="WhatsApp" icone="logo-whatsapp" onPress={() => { void Linking.openURL(whatsappLink(c.whatsapp)); }} /> : undefined} />);
          })}
          <BotaoMais total={filtrados.length} limite={limite} onMais={mais} />
        </>}
    </Tela>
  );
}
