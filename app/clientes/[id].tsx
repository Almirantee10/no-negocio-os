import { useSessao } from '../../src/lib/queries/sessao';
import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import { useCliente, useSalvarEndereco, useSalvarEquipamento } from '../../src/lib/queries/clientes';
import { equipamentoSchema, whatsappLink } from '../../src/lib/schemas/cliente';
import { FormCliente } from '../../src/components/FormCliente';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Erro, Tela, Texto, Titulo } from '../../src/components/ui';

export default function ClienteDetalhe() {
  const { pode } = useSessao();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useCliente(id);
  const [editando, setEditando] = useState(false); const [novoEq, setNovoEq] = useState(false); const [novoEnd, setNovoEnd] = useState(false);
  const [eq, setEq] = useState({ nome: '', categoria: '', marca: '', modelo: '', serie: '', ano_fabricacao: '', local_instalacao: '' });
  const [end, setEnd] = useState({ rotulo: '', logradouro: '', numero: '', bairro: '', cidade: '' });
  const [erroEq, setErroEq] = useState<string | null>(null);
  const salvarEq = useSalvarEquipamento(id); const salvarEnd = useSalvarEndereco(id);
  if (isLoading) return <Tela><Cabecalho titulo="Cliente" /><Carregando /></Tela>;
  if (error || !data) return <Tela><Cabecalho titulo="Cliente" /><Erro mensagem="Não foi possível carregar o cliente." onTentar={() => refetch()} /></Tela>;
  const { cliente: c } = data;
  async function addEq() {
    const r = equipamentoSchema.safeParse(eq); if (!r.success) return setErroEq(r.error.issues[0].message);
    setErroEq(null);
    try { await salvarEq.mutateAsync(r.data); setNovoEq(false); setEq({ nome: '', categoria: '', marca: '', modelo: '', serie: '', ano_fabricacao: '', local_instalacao: '' }); } catch { setErroEq('Não foi possível salvar o equipamento.'); }
  }
  async function addEnd() {
    try { await salvarEnd.mutateAsync(end); setNovoEnd(false); setEnd({ rotulo: '', logradouro: '', numero: '', bairro: '', cidade: '' }); } catch { setErroEq('Não foi possível salvar o endereço.'); }
  }
  return (
    <Tela>
      <Cabecalho titulo={c.nome} />
      {editando ? <FormCliente inicial={c} aoSalvar={() => setEditando(false)} /> : (
        <Cartao>
          <Texto muted>{c.whatsapp ?? c.telefone ?? 'Sem WhatsApp'} {c.doc ? `· ${c.doc}` : ''}</Texto>
          {(c.contatos ?? []).map((x, i) => (
            <View key={i} style={{ marginTop: 6 }}>
              <Texto muted>{x.rotulo ? `${x.rotulo}: ` : 'Contato: '}{x.numero}</Texto>
              <Botao titulo={`WhatsApp${x.rotulo ? ' · ' + x.rotulo : ''}`} variante="secundario" onPress={() => Linking.openURL(whatsappLink(x.numero))} style={{ minHeight: 40, marginTop: 4 }} />
            </View>
          ))}
          {c.email ? <Texto muted>{c.email}</Texto> : null}
          <Botao titulo="Editar dados" variante="secundario" onPress={() => setEditando(true)} style={{ marginTop: 8 }} />
          {c.whatsapp ? <Botao titulo="Conversar no WhatsApp" onPress={() => Linking.openURL(whatsappLink(c.whatsapp!))} style={{ marginTop: 8 }} /> : null}
        </Cartao>)}
      {pode('orcamento.criar') ? <Botao titulo="Novo orçamento" onPress={() => router.push(`/orcamentos/novo?cliente=${c.id}`)} /> : null}
      <Botao titulo="Nova O.S." variante="secundario" onPress={() => router.push(`/os/nova?cliente=${c.id}`)} />

      <Titulo>Equipamentos</Titulo>
      {data.equipamentos.map((e: any) => <Cartao key={e.id}><Texto style={{ fontWeight: '700' }}>{e.nome}</Texto><Texto muted>{[e.marca, e.modelo, e.serie].filter(Boolean).join(' · ') || 'Sem detalhes'}</Texto></Cartao>)}
      {novoEq ? (<>
        <Campo rotulo="Nome do equipamento *" value={eq.nome} onChangeText={(v) => setEq({ ...eq, nome: v })} testID="eq-nome" />
        <Campo rotulo="Categoria" value={eq.categoria} onChangeText={(v) => setEq({ ...eq, categoria: v })} />
        <Campo rotulo="Marca" value={eq.marca} onChangeText={(v) => setEq({ ...eq, marca: v })} />
        <Campo rotulo="Modelo" value={eq.modelo} onChangeText={(v) => setEq({ ...eq, modelo: v })} />
        <Campo rotulo="Número de série" value={eq.serie} onChangeText={(v) => setEq({ ...eq, serie: v })} />
        <Campo rotulo="Ano de fabricação" value={eq.ano_fabricacao} onChangeText={(v) => setEq({ ...eq, ano_fabricacao: v })} keyboardType="number-pad" />
        <Campo rotulo="Local de instalação" value={eq.local_instalacao} onChangeText={(v) => setEq({ ...eq, local_instalacao: v })} />
        {erroEq ? <Erro mensagem={erroEq} /> : null}
        <Botao titulo="Salvar equipamento" onPress={addEq} carregando={salvarEq.isPending} />
      </>) : <Botao titulo="+ Equipamento" variante="secundario" onPress={() => setNovoEq(true)} />}

      <Titulo>Endereços</Titulo>
      {data.enderecos.map((e: any) => <Cartao key={e.id}><Texto>{[e.rotulo, e.logradouro, e.numero, e.bairro, e.cidade].filter(Boolean).join(', ')}</Texto></Cartao>)}
      {novoEnd ? (<>
        <Campo rotulo="Rótulo (ex.: Casa, Loja)" value={end.rotulo} onChangeText={(v) => setEnd({ ...end, rotulo: v })} />
        <Campo rotulo="Rua" value={end.logradouro} onChangeText={(v) => setEnd({ ...end, logradouro: v })} />
        <Campo rotulo="Número" value={end.numero} onChangeText={(v) => setEnd({ ...end, numero: v })} />
        <Campo rotulo="Bairro" value={end.bairro} onChangeText={(v) => setEnd({ ...end, bairro: v })} />
        <Campo rotulo="Cidade" value={end.cidade} onChangeText={(v) => setEnd({ ...end, cidade: v })} />
        <Botao titulo="Salvar endereço" onPress={addEnd} carregando={salvarEnd.isPending} />
      </>) : <Botao titulo="+ Endereço" variante="secundario" onPress={() => setNovoEnd(true)} />}

      <Titulo>Histórico</Titulo>
      {data.os.length === 0 && data.orcamentos.length === 0 ? <Texto muted>Nenhuma O.S. ou orçamento ainda.</Texto> : null}
      {data.os.map((o: any) => <Cartao key={o.id} onPress={() => router.push(`/os/${o.id}`)}><Texto>O.S. #{o.numero} · {o.status}</Texto></Cartao>)}
      {data.orcamentos.map((o: any) => <Cartao key={o.id} onPress={() => router.push(`/orcamentos/${o.id}`)}><Texto>Orçamento #{o.numero} · {o.status}</Texto></Cartao>)}
    </Tela>
  );
}
