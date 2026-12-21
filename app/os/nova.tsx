import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useCliente } from '../../src/lib/queries/clientes';
import { useOsMutations, useTiposECategorias } from '../../src/lib/queries/os';
import { CampoCliente } from '../../src/components/CampoCliente';
import { Botao, Cabecalho, Campo, Chip, Erro, Tela, Texto } from '../../src/components/ui';

const PRIORIDADES = [{ id: 'baixa', n: 'Baixa' }, { id: 'normal', n: 'Normal' }, { id: 'alta', n: 'Alta' }, { id: 'urgente', n: 'Urgente' }];

export default function NovaOs() {
  const { cliente: pre } = useLocalSearchParams<{ cliente?: string }>();
  const pr = useCliente(pre);
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(null);
  const clienteAtual = cliente ?? (pr.data ? { id: pr.data.cliente.id, nome: pr.data.cliente.nome } : null);
  const [equip, setEquip] = useState<string | null>(null); const [end, setEnd] = useState<string | null>(null);
  const [tipo, setTipo] = useState<string | null>(null); const [cat, setCat] = useState<string | null>(null); const [prio, setPrio] = useState('normal');
  const [descricao, setDescricao] = useState(''); const [defeito, setDefeito] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const tc = useTiposECategorias(); const { criar } = useOsMutations();
  const cd = useCliente(clienteAtual?.id);

  async function abrir() {
    setErro(null);
    if (!clienteAtual) return setErro('Escolha o cliente.');
    if (!descricao.trim()) return setErro('Descreva o que o cliente pediu.');
    try {
      const id = await criar.mutateAsync({ cliente_id: clienteAtual.id, equipamento_id: equip, endereco_id: end, tipo_id: tipo, categoria_id: cat, prioridade: prio, descricao: descricao.trim(), defeito: defeito.trim() || null } as any);
      router.replace(`/os/${id}`);
    } catch (e: any) { setErro(e.message); }
  }
  return (
    <Tela>
      <Cabecalho titulo="Nova O.S." />
      <CampoCliente valor={clienteAtual} onChange={(c) => { setCliente(c); setEquip(null); setEnd(null); }} />
      {cd.data?.equipamentos.length ? <><Texto style={{ fontWeight: '700' }}>Equipamento</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{cd.data.equipamentos.map((e: any) => <Chip key={e.id} rotulo={e.nome} ativo={equip === e.id} onPress={() => setEquip(equip === e.id ? null : e.id)} />)}</View></> : null}
      {cd.data?.enderecos.length ? <><Texto style={{ fontWeight: '700' }}>Endereço do atendimento</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{cd.data.enderecos.map((e: any) => <Chip key={e.id} rotulo={e.rotulo || e.logradouro || 'Endereço'} ativo={end === e.id} onPress={() => setEnd(end === e.id ? null : e.id)} />)}</View></> : null}
      <Texto style={{ fontWeight: '700' }}>Tipo de atendimento</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{tc.data?.tipos.map((t) => <Chip key={t.id} rotulo={t.nome} ativo={tipo === t.id} onPress={() => setTipo(tipo === t.id ? null : t.id)} />)}</View>
      {tc.data?.categorias.length ? <><Texto style={{ fontWeight: '700' }}>Categoria do serviço</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{tc.data.categorias.map((t) => <Chip key={t.id} rotulo={t.nome} ativo={cat === t.id} onPress={() => setCat(cat === t.id ? null : t.id)} />)}</View></> : null}
      <Texto style={{ fontWeight: '700' }}>Prioridade</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PRIORIDADES.map((p) => <Chip key={p.id} rotulo={p.n} ativo={prio === p.id} onPress={() => setPrio(p.id)} />)}</View>
      <Campo rotulo="O que o cliente pediu? *" value={descricao} onChangeText={setDescricao} multiline testID="os-desc" />
      <Campo rotulo="Defeito informado" value={defeito} onChangeText={setDefeito} multiline />
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Abrir O.S." onPress={abrir} carregando={criar.isPending} />
    </Tela>
  );
}
