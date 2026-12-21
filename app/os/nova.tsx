import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useCliente } from '../../src/lib/queries/clientes';
import { useOsMutations, useTiposECategorias } from '../../src/lib/queries/os';
import { CampoCliente } from '../../src/components/CampoCliente';
import { Botao, Cabecalho, Campo, Erro, Tela } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';

const PRIORIDADES = [{ id: 'baixa', n: 'Baixa' }, { id: 'normal', n: 'Normal' }, { id: 'alta', n: 'Alta' }, { id: 'urgente', n: 'Urgente' }];

export default function NovaOs() {
  const { cliente: pre } = useLocalSearchParams<{ cliente?: string }>();
  const pr = useCliente(pre);
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(null);
  const clienteAtual = cliente ?? (pr.data ? { id: pr.data.cliente.id, nome: pr.data.cliente.nome } : null);
  const [equip, setEquip] = useState<string | null>(null); const [end, setEnd] = useState<string | null>(null);
  const [tipo, setTipo] = useState<string | null>(null); const [cat, setCat] = useState<string | null>(null); const [prio, setPrio] = useState('normal'); const [modalidade, setModalidade] = useState('valor_fechado');
  const [descricao, setDescricao] = useState(''); const [defeito, setDefeito] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const tc = useTiposECategorias(); const { criar } = useOsMutations();
  const cd = useCliente(clienteAtual?.id);

  async function abrir() {
    setErro(null);
    if (!clienteAtual) return setErro('Escolha o cliente.');
    if (!descricao.trim()) return setErro('Descreva o que o cliente pediu.');
    try {
      const id = await criar.mutateAsync({ cliente_id: clienteAtual.id, equipamento_id: equip, endereco_id: end, tipo_id: tipo, categoria_id: cat, prioridade: prio, modalidade, descricao: descricao.trim(), defeito: defeito.trim() || null } as any);
      router.replace(`/os/${id}`);
    } catch (e: any) { setErro(e.message); }
  }
  return (
    <Tela>
      <Cabecalho titulo="Nova O.S." />
      <CampoCliente valor={clienteAtual} onChange={(c) => { setCliente(c); setEquip(null); setEnd(null); }} />
      {cd.data?.equipamentos.length ? <Seletor rotulo="Equipamento" opcoes={cd.data.equipamentos.map((e: any) => ({ id: e.id, rotulo: e.nome, sub: [e.marca, e.modelo].filter(Boolean).join(' ') }))} valor={equip} onChange={setEquip} placeholder="Selecionar equipamento" testID="sel-equip" /> : null}
      {cd.data?.enderecos.length ? <Seletor rotulo="Endereço do atendimento" opcoes={cd.data.enderecos.map((e: any) => ({ id: e.id, rotulo: e.rotulo || e.logradouro || 'Endereço', sub: e.logradouro }))} valor={end} onChange={setEnd} placeholder="Selecionar endereço" /> : null}
      <Seletor rotulo="Tipo de atendimento" opcoes={(tc.data?.tipos ?? []).map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipo} onChange={setTipo} placeholder="Selecionar tipo" carregando={tc.isLoading} testID="sel-tipo" onNovo={() => router.push('/cadastros/tipos')} rotuloNovo="Cadastrar novo tipo" />
      {tc.data?.categorias.length ? <Seletor rotulo="Categoria do serviço" opcoes={tc.data.categorias.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={cat} onChange={setCat} placeholder="Selecionar categoria" /> : null}
      <Seletor rotulo="Prioridade" opcoes={PRIORIDADES.map((x) => ({ id: x.id, rotulo: x.n }))} valor={prio} onChange={(v) => setPrio(v ?? 'normal')} testID="sel-prio" />
      <Seletor rotulo="Modalidade de cobrança" opcoes={[{ id: 'valor_fechado', rotulo: 'Valor fechado', sub: 'Preço combinado; horas e km opcionais' }, { id: 'hora_corrida', rotulo: 'Hora corrida', sub: 'Cobrança pelo tempo trabalhado' }]} valor={modalidade} onChange={(v) => setModalidade(v ?? 'valor_fechado')} testID="sel-modalidade" />
      <Campo rotulo="O que o cliente pediu? *" value={descricao} onChangeText={setDescricao} multiline testID="os-desc" />
      <Campo rotulo="Defeito informado" value={defeito} onChangeText={setDefeito} multiline />
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Abrir O.S." onPress={abrir} carregando={criar.isPending} />
    </Tela>
  );
}
