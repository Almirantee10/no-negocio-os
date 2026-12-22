import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useCliente } from '../../src/lib/queries/clientes';
import { useOsMutations, useTiposECategorias } from '../../src/lib/queries/os';
import { CampoCliente } from '../../src/components/CampoCliente';
import { Botao, Cabecalho, Campo, Cartao, Erro, Tela } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { useEquipe } from '../../src/lib/queries/equipe';
import { useSessao } from '../../src/lib/queries/sessao';
import { vale } from '../../src/lib/sugestoes';
import { supabase } from '../../src/lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { TIPOS_NEGOCIO, permiteHoraCorrida, tiposDaEmpresa } from '../../src/lib/tiposNegocio';

const PRIORIDADES = [{ id: 'baixa', n: 'Baixa' }, { id: 'normal', n: 'Normal' }, { id: 'alta', n: 'Alta' }, { id: 'urgente', n: 'Urgente' }];

export default function NovaOs() {
  const { cliente: pre } = useLocalSearchParams<{ cliente?: string }>();
  const pr = useCliente(pre);
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(null);
  const clienteAtual = cliente ?? (pr.data ? { id: pr.data.cliente.id, nome: pr.data.cliente.nome } : null);
  const [equip, setEquip] = useState<string | null>(null); const [end, setEnd] = useState<string | null>(null);
  const [tipo, setTipo] = useState<string | null>(null); const [cat, setCat] = useState<string | null>(null); const [prio, setPrio] = useState('normal'); const [modalidade, setModalidade] = useState('valor_fechado');
  const [servicoId, setServicoId] = useState<string | null>(null); const [novo, setNovo] = useState<null | 'tipo' | 'categoria'>(null); const [nomeNovo, setNomeNovo] = useState(''); const [erroNovo, setErroNovo] = useState<string | null>(null); const qc = useQueryClient();
  const [descricao, setDescricao] = useState(''); const [defeito, setDefeito] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const tc = useTiposECategorias(); const { criar } = useOsMutations();
  const { session, pode, empresa } = useSessao(); const eq = useEquipe(); const [tecnico, setTecnico] = useState<string | null>(null);
  const profissionais = (eq.data ?? []).filter((m) => m.ativo && m.atende); const euId = session?.user.id ?? null;
  const tecnicoAtual = tecnico ?? (profissionais.length <= 1 ? euId : euId); // sozinho: ele mesmo; com equipe: padrão = eu, editável
  const podeEscolher = pode('os.ver_todas') && profissionais.length > 1;
  const cd = useCliente(clienteAtual?.id);
  const tiposEmp = tiposDaEmpresa(empresa as any); const [tipoNeg, setTipoNeg] = useState<string | null>(null); const tipoNegocio = tipoNeg && tiposEmp.includes(tipoNeg as any) ? tipoNeg : tiposEmp[0];

  // tipo -> categoria -> serviço, filtrados pelo tipo de negócio da O.S.; troca de tipo de negócio limpa o que deixou de valer
  const tiposVis = (tc.data?.tipos ?? []).filter((x) => vale(x.segmentos, tipoNegocio));
  const catsVis = (tc.data?.categorias ?? []).filter((x) => vale(x.segmentos, tipoNegocio));
  const servVis = (tc.data?.servicos ?? []).filter((x) => vale(x.segmentos, tipoNegocio) && (!cat || x.categoria_id === cat) && (!tipo || x.tipos_ids.length === 0 || x.tipos_ids.includes(tipo)));
  const tipoOk = tipo && tiposVis.some((x) => x.id === tipo) ? tipo : null; const catOk = cat && catsVis.some((x) => x.id === cat) ? cat : null;
  const servicoAtual = (tc.data?.servicos ?? []).find((x) => x.id === servicoId && (!catOk || x.categoria_id === catOk)) ?? null;
  function escolherServico(id: string | null) {
    setServicoId(id); const sv = (tc.data?.servicos ?? []).find((x) => x.id === id); if (!sv) return;
    setCat(sv.categoria_id); if (!descricao.trim()) setDescricao(sv.descricao?.trim() || sv.nome);
  }
  async function criarNovo() {
    setErroNovo(null); const n = nomeNovo.trim(); if (n.length < 2) return setErroNovo('Informe o nome (mínimo 2 caracteres).');
    const tabela = novo === 'tipo' ? 'tipos_atendimento' : 'categorias_servico';
    const { data, error } = await supabase.from(tabela).insert({ empresa_id: empresa!.id, nome: n, segmentos: [tipoNegocio] }).select('id').single();
    if (error) return setErroNovo(error.code === '23505' ? 'Já existe um cadastro com esse nome.' : 'Sem permissão para cadastrar. Peça a quem gerencia o negócio.');
    await qc.invalidateQueries({ queryKey: ['tipos-cat'] }); if (novo === 'tipo') setTipo(data.id); else setCat(data.id); setNovo(null); setNomeNovo('');
  }

  async function abrir() {
    setErro(null);
    if (!clienteAtual) return setErro('Escolha o cliente.');
    if (!descricao.trim()) return setErro('Descreva o que o cliente pediu.');
    try {
      const id = await criar.mutateAsync({ cliente_id: clienteAtual.id, equipamento_id: equip, endereco_id: end, tecnico_id: tecnicoAtual, tipo_id: tipoOk, categoria_id: catOk, servico_id: servicoAtual?.id ?? null, garantia_dias: servicoAtual?.garantia_dias || undefined, prioridade: prio, modalidade: permiteHoraCorrida(tipoNegocio) ? modalidade : 'valor_fechado', tipo_negocio: tipoNegocio, descricao: descricao.trim(), defeito: defeito.trim() || null } as any);
      router.replace(`/os/${id}`);
    } catch (e: any) { setErro(e.message); }
  }
  return (
    <Tela colunas>
      <Cabecalho titulo="Nova O.S." />
      <CampoCliente valor={clienteAtual} onChange={(c) => { setCliente(c); setEquip(null); setEnd(null); }} />
      {cd.data?.equipamentos.length ? <Seletor rotulo="Equipamento" opcoes={cd.data.equipamentos.map((e: any) => ({ id: e.id, rotulo: e.nome, sub: [e.marca, e.modelo].filter(Boolean).join(' ') }))} valor={equip} onChange={setEquip} placeholder="Selecionar equipamento" testID="sel-equip" /> : null}
      {cd.data?.enderecos.length ? <Seletor rotulo="Endereço do atendimento" opcoes={cd.data.enderecos.map((e: any) => ({ id: e.id, rotulo: e.rotulo || e.logradouro || 'Endereço', sub: e.logradouro }))} valor={end} onChange={setEnd} placeholder="Selecionar endereço" /> : null}
      <Seletor rotulo="Tipo de atendimento" opcoes={tiposVis.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipoOk} onChange={(v) => { setTipo(v); setServicoId(null); }} placeholder="Selecionar tipo" carregando={tc.isLoading} testID="sel-tipo" onNovo={() => { setNovo('tipo'); setNomeNovo(''); setErroNovo(null); }} rotuloNovo="Cadastrar novo tipo" />
      <Seletor rotulo="Categoria do serviço" opcoes={catsVis.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={catOk} onChange={(v) => { setCat(v); setServicoId(null); }} placeholder="Selecionar categoria" carregando={tc.isLoading} testID="sel-categoria" onNovo={() => { setNovo('categoria'); setNomeNovo(''); setErroNovo(null); }} rotuloNovo="Cadastrar nova categoria" />
      {novo ? <Cartao><Campo rotulo={novo === 'tipo' ? 'Novo tipo de atendimento' : 'Nova categoria'} value={nomeNovo} onChangeText={setNomeNovo} testID="novo-nome" />{erroNovo ? <Erro mensagem={erroNovo} /> : null}<View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Salvar e usar" onPress={criarNovo} testID="novo-salvar" style={{ flex: 1 }} /><Botao titulo="Cancelar" variante="secundario" onPress={() => setNovo(null)} style={{ flex: 1 }} /></View></Cartao> : null}
      {(tc.data?.servicos.length ?? 0) > 0 ? <Seletor rotulo="Serviço específico (opcional)" opcoes={servVis.map((x) => ({ id: x.id, rotulo: x.nome, sub: (tc.data?.categorias.find((c) => c.id === x.categoria_id)?.nome ?? '') + (x.garantia_dias ? ` · garantia ${x.garantia_dias} dias` : '') }))} valor={servicoAtual?.id ?? null} onChange={escolherServico} placeholder="Buscar serviço" testID="sel-servico" onNovo={() => router.push('/cadastros/servicos')} rotuloNovo="Cadastrar novo serviço" /> : null}
      {podeEscolher ? <>
        <Seletor rotulo="Técnico responsável" opcoes={profissionais.map((m) => ({ id: m.user_id, rotulo: m.eu ? `${m.nome} (você)` : m.nome, sub: [m.papel === 'proprietario' ? 'Administrador' : m.cargo].filter(Boolean).join(' · ') }))} valor={tecnicoAtual} onChange={(v) => setTecnico(v)} testID="sel-tecnico" />
        {tecnicoAtual !== euId ? <Botao titulo="Atribuir a mim" variante="secundario" onPress={() => setTecnico(euId)} testID="atribuir-a-mim" style={{ minHeight: 44 }} /> : null}
      </> : null}
      <Seletor rotulo="Prioridade" opcoes={PRIORIDADES.map((x) => ({ id: x.id, rotulo: x.n }))} valor={prio} onChange={(v) => setPrio(v ?? 'normal')} testID="sel-prio" />
      {tiposEmp.length > 1 ? <Seletor rotulo="Tipo de negócio" titulo="Tipo de negócio" opcoes={TIPOS_NEGOCIO.filter((x) => tiposEmp.includes(x.id)).map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipoNegocio} onChange={(v) => v && setTipoNeg(v)} testID="os-tipo-negocio" /> : null}
      {permiteHoraCorrida(tipoNegocio) ? <Seletor rotulo="Modalidade de cobrança" opcoes={[{ id: 'valor_fechado', rotulo: 'Valor fechado', sub: 'Preço combinado; horas e km opcionais' }, { id: 'hora_corrida', rotulo: 'Hora corrida', sub: 'Cobrança pelo tempo trabalhado' }]} valor={modalidade} onChange={(v) => setModalidade(v ?? 'valor_fechado')} testID="sel-modalidade" /> : null}
      <Campo rotulo="O que o cliente pediu? *" value={descricao} onChangeText={setDescricao} multiline testID="os-desc" />
      <Campo rotulo="Defeito informado" value={defeito} onChangeText={setDefeito} multiline />
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Abrir O.S." onPress={abrir} carregando={criar.isPending} />
    </Tela>
  );
}
