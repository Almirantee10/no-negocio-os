import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useCliente } from '../../src/lib/queries/clientes';
import { useOsMutations, useTiposECategorias } from '../../src/lib/queries/os';
import { CampoCliente } from '../../src/components/CampoCliente';
import { Botao, Cabecalho, Campo, Cartao, Chip, Erro, Secao, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { useEquipe } from '../../src/lib/queries/equipe';
import { useSessao } from '../../src/lib/queries/sessao';
import { vale } from '../../src/lib/sugestoes';
import { supabase } from '../../src/lib/supabase';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { useCadastro, useTiposAtivos, useVinculos } from '../../src/lib/queries/cadastros';
import { guardarPreRec } from '../../src/lib/preRecebimento';
import { TIPOS_NEGOCIO, permiteHoraCorrida, tiposDaEmpresa } from '../../src/lib/tiposNegocio';

// Rascunho em memória: ao sair para cadastrar algo (ex.: novo serviço) e voltar, o que já foi preenchido não se perde.
type Rasc = { cliente: { id: string; nome: string } | null; equip: string | null; end: string | null; tipo: string | null; cat: string | null; prio: string; modalidade: string; servicoId: string | null; tipoNeg: string | null; descricao: string; defeito: string };
let rascunho: Rasc | null = null;

const PRIORIDADES = [{ id: 'baixa', n: 'Baixa' }, { id: 'normal', n: 'Normal' }, { id: 'alta', n: 'Alta' }, { id: 'urgente', n: 'Urgente' }];

export default function NovaOs() {
  const { cliente: pre } = useLocalSearchParams<{ cliente?: string }>();
  const pr = useCliente(pre);
  const r0 = pre ? null : rascunho;
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(r0?.cliente ?? null);
  const clienteAtual = cliente ?? (pr.data ? { id: pr.data.cliente.id, nome: pr.data.cliente.nome } : null);
  const [equip, setEquip] = useState<string | null>(r0?.equip ?? null); const [end, setEnd] = useState<string | null>(r0?.end ?? null);
  const [tipo, setTipo] = useState<string | null>(r0?.tipo ?? null); const [cat, setCat] = useState<string | null>(r0?.cat ?? null); const [prio, setPrio] = useState(r0?.prio ?? 'normal'); const [modalidade, setModalidade] = useState(r0?.modalidade ?? 'valor_fechado');
  const [servicoId, setServicoId] = useState<string | null>(r0?.servicoId ?? null); const [novo, setNovo] = useState<null | 'tipo' | 'categoria'>(null); const [nomeNovo, setNomeNovo] = useState(''); const [erroNovo, setErroNovo] = useState<string | null>(null); const qc = useQueryClient();
  const [descricao, setDescricao] = useState(r0?.descricao ?? ''); const [defeito, setDefeito] = useState(r0?.defeito ?? ''); const [erroCliente, setErroCliente] = useState<string | null>(null); const [erroDesc, setErroDesc] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const tc = useTiposECategorias(); const { criar } = useOsMutations();
  const { session, pode, empresa } = useSessao(); const eq = useEquipe(); const [tecnico, setTecnico] = useState<string | null>(null);
  const profissionais = (eq.data ?? []).filter((m) => m.ativo && m.atende); const euId = session?.user.id ?? null;
  const tecnicoAtual = tecnico ?? (profissionais.length <= 1 ? euId : euId); // sozinho: ele mesmo; com equipe: padrão = eu, editável
  const podeEscolher = pode('os.ver_todas') && profissionais.length > 1;
  const cd = useCliente(clienteAtual?.id);
  const catsEq = useCadastro('categorias_equipamento'); const tiposEq = useCadastro('tipos_equipamento'); const marcasEq = useCadastro('marcas_equipamento'); const modelosEq = useCadastro('modelos_equipamento'); const acCad = useCadastro('acessorios'); const vinc = useVinculos(); const { tipos: tiposAtivos } = useTiposAtivos();
  const [eqCat, setEqCat] = useState<string | null>(null); const [eqTipo, setEqTipo] = useState<string | null>(null); const [eqMarca, setEqMarca] = useState<string | null>(null); const [eqModelo, setEqModelo] = useState<string | null>(null); const [eqAc, setEqAc] = useState<string[]>([]); const [eqConf, setEqConf] = useState<null | { cat?: string | null; tipo?: string | null }>(null);
  const [orcOpc, setOrcOpc] = useState<'sem' | 'criar' | 'vincular'>('sem'); const [orcVinc, setOrcVinc] = useState<string | null>(null);
  const livres = useQuery({ queryKey: ['orcs-livres', clienteAtual?.id], enabled: orcOpc === 'vincular' && !!clienteAtual, queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status').eq('cliente_id', clienteAtual!.id).is('os_id', null).in('status', ['rascunho', 'enviado', 'visualizado', 'aprovado']).order('numero', { ascending: false }); if (error) throw error; return data ?? []; } });
  const tiposEmp = tiposDaEmpresa(empresa as any); const [tipoNeg, setTipoNeg] = useState<string | null>(r0?.tipoNeg ?? null); const tipoNegocio = tipoNeg && tiposEmp.includes(tipoNeg as any) ? tipoNeg : tiposEmp[0];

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

  React.useEffect(() => { rascunho = { cliente, equip, end, tipo, cat, prio, modalidade, servicoId, tipoNeg, descricao, defeito }; }, [cliente, equip, end, tipo, cat, prio, modalidade, servicoId, tipoNeg, descricao, defeito]);
  const enviando = React.useRef(false); const modEf = permiteHoraCorrida(tipoNegocio) ? modalidade : 'valor_fechado'; const podeOrc = pode('orcamento.criar');
  async function abrir() {
    if (enviando.current) return; setErro(null); setErroCliente(null); setErroDesc(null);
    if (!clienteAtual) return setErroCliente('Escolha o cliente.');
    if (!descricao.trim()) return setErroDesc('Descreva o que o cliente pediu.');
    enviando.current = true;
    try {
      const id = await criar.mutateAsync({ cliente_id: clienteAtual.id, equipamento_id: equip, endereco_id: end, tecnico_id: tecnicoAtual, tipo_id: tipoOk, categoria_id: catOk, servico_id: servicoAtual?.id ?? null, garantia_dias: servicoAtual?.garantia_dias || undefined, prioridade: prio, modalidade: permiteHoraCorrida(tipoNegocio) ? modalidade : 'valor_fechado', tipo_negocio: tipoNegocio, descricao: descricao.trim(), defeito: defeito.trim() || null } as any);
      rascunho = null;
      if (modEf === 'valor_fechado' && orcOpc === 'criar') {
        const { data: oid, error: eo } = await supabase.rpc('os_gerar_orcamento', { p_os: id, p_tipo: 'inicial' });
        if (!eo && oid) return router.replace(`/orcamentos/${oid}`);
      } else if (modEf === 'valor_fechado' && orcOpc === 'vincular' && orcVinc) {
        await supabase.rpc('os_vincular_orcamento', { p_os: id, p_orc: orcVinc });
      }
      if (tipoNegocio === 'interna' && eqTipo) {
        const lista = (vinc.data ?? []).filter((v) => v.tipo_id === eqTipo).sort((a, b) => a.ordem - b.ordem).map((v) => (acCad.data ?? []).find((x) => x.id === v.acessorio_id)).filter((x): x is NonNullable<typeof x> => !!x && x.ativo);
        guardarPreRec({ osId: id, cat: eqCat, tipo: (tiposEq.data ?? []).find((x) => x.id === eqTipo)?.nome ?? '', marca: eqMarca, modelo: eqModelo, acessorios: lista.filter((a) => eqAc.includes(a.id)).map((a) => ({ id: a.id, nome: a.nome, qtd: 1 })) });
      }
      router.replace(`/os/${id}`);
    } catch (e: any) { setErro(e.message); enviando.current = false; }
  }
  return (
    <Tela colunas>
      <Cabecalho titulo="Nova O.S." />
      <Secao titulo="Atendimento" />
      <CampoCliente valor={clienteAtual} onChange={(c) => { setCliente(c); setEquip(null); setEnd(null); setErroCliente(null); }} />
      {erroCliente ? <Erro mensagem={erroCliente} /> : null}
      {cd.data?.equipamentos.length ? <Seletor rotulo="Equipamento" opcoes={cd.data.equipamentos.map((e: any) => ({ id: e.id, rotulo: e.nome, sub: [e.marca, e.modelo].filter(Boolean).join(' ') }))} valor={equip} onChange={setEquip} placeholder="Selecionar equipamento" testID="sel-equip" /> : null}
      {cd.data?.enderecos.length ? <Seletor rotulo="Endereço do atendimento" opcoes={cd.data.enderecos.map((e: any) => ({ id: e.id, rotulo: e.rotulo || e.logradouro || 'Endereço', sub: e.logradouro }))} valor={end} onChange={setEnd} placeholder="Selecionar endereço" /> : null}
      {tipoNegocio === 'interna' ? (() => {
        const catsOk = (catsEq.data ?? []).filter((c) => c.ativo && tiposAtivos.some((x) => x.categoria_id === c.id));
        const tiposDaCat = tiposAtivos.filter((x) => !catsOk.length || x.categoria_id === eqCat);
        const marcasDaCat = (marcasEq.data ?? []).filter((x) => x.ativo && x.categoria_id === eqCat); const marcaId = marcasDaCat.find((x) => x.nome === eqMarca)?.id ?? null;
        const modelosDaMarca = (modelosEq.data ?? []).filter((x) => x.ativo && x.marca_id === marcaId);
        const acLista = !eqTipo ? [] : (vinc.data ?? []).filter((v) => v.tipo_id === eqTipo).sort((a, b) => a.ordem - b.ordem).map((v) => (acCad.data ?? []).find((x) => x.id === v.acessorio_id)).filter((x): x is NonNullable<typeof x> => !!x && x.ativo);
        const trocar = (cat: string | null | undefined, tipo: string | null | undefined, forcar = false) => {
          if (!forcar && (eqAc.length || eqMarca)) return setEqConf({ cat, tipo });
          if (cat !== undefined) { setEqCat(cat); setEqTipo(null); } if (tipo !== undefined) setEqTipo(tipo);
          setEqMarca(null); setEqModelo(null); setEqAc([]); setEqConf(null);
        };
        return <>
          <Secao titulo="Identificação do equipamento" />
          {catsOk.length ? <Seletor rotulo="Categoria" titulo="Categoria" opcoes={catsOk.map((c) => ({ id: c.id, rotulo: c.nome }))} valor={eqCat} onChange={(v) => { if (v !== eqCat) trocar(v, null); }} placeholder="Selecionar categoria" testID="os-eq-categoria" /> : null}
          <Seletor rotulo="Tipo de equipamento" titulo="Tipo de equipamento" opcoes={tiposDaCat.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={eqTipo} onChange={(v) => { if (v !== eqTipo) trocar(undefined, v); }} placeholder={catsOk.length && !eqCat ? 'Escolha a categoria primeiro' : 'Selecionar equipamento'} testID="os-eq-tipo" />
          {eqConf ? <Cartao testID="os-eq-confirma"><Texto>Trocar a seleção vai limpar marca, modelo e acessórios já escolhidos. Continuar?</Texto>
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setEqConf(null)} style={{ flex: 1 }} /><Botao titulo="Trocar" onPress={() => trocar(eqConf.cat, eqConf.tipo, true)} testID="os-eq-confirmar" style={{ flex: 1 }} /></View></Cartao> : null}
          {eqTipo && marcasDaCat.length ? <Seletor rotulo="Marca (opcional)" titulo="Marca" opcoes={marcasDaCat.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={eqMarca} onChange={(v) => { setEqMarca(v); setEqModelo(null); }} placeholder="Não informar" testID="os-eq-marca" /> : null}
          {eqTipo && eqMarca && modelosDaMarca.length ? <Seletor rotulo="Modelo (opcional)" titulo="Modelo" opcoes={modelosDaMarca.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={eqModelo} onChange={setEqModelo} placeholder="Não informar" testID="os-eq-modelo" /> : null}
          {eqTipo && acLista.length ? <><Texto style={{ fontWeight: '700' }}>Acessórios deste equipamento</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{acLista.map((a) => <Chip key={a.id} rotulo={a.nome} ativo={eqAc.includes(a.id)} onPress={() => setEqAc((l) => (l.includes(a.id) ? l.filter((x) => x !== a.id) : [...l, a.id]))} testID={`os-eq-ac-${a.nome}`} />)}</View>
            <Texto muted>O checklist deste equipamento e os detalhes do recebimento abrem logo após criar a O.S.</Texto></> : null}
        </>; })() : null}
      <Secao titulo="Classificação" />
      <Seletor rotulo="Tipo de atendimento" opcoes={tiposVis.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipoOk} onChange={(v) => { setTipo(v); setServicoId(null); }} placeholder="Selecionar tipo" carregando={tc.isLoading} testID="sel-tipo" onNovo={() => { setNovo('tipo'); setNomeNovo(''); setErroNovo(null); }} rotuloNovo="Cadastrar novo tipo" />
      <Seletor rotulo="Categoria do serviço" opcoes={catsVis.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={catOk} onChange={(v) => { setCat(v); setServicoId(null); }} placeholder="Selecionar categoria" carregando={tc.isLoading} testID="sel-categoria" onNovo={() => { setNovo('categoria'); setNomeNovo(''); setErroNovo(null); }} rotuloNovo="Cadastrar nova categoria" />
      {novo ? <Cartao><Campo rotulo={novo === 'tipo' ? 'Novo tipo de atendimento' : 'Nova categoria'} value={nomeNovo} onChangeText={setNomeNovo} testID="novo-nome" />{erroNovo ? <Erro mensagem={erroNovo} /> : null}<View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Salvar e usar" onPress={criarNovo} testID="novo-salvar" style={{ flex: 1 }} /><Botao titulo="Cancelar" variante="secundario" onPress={() => setNovo(null)} style={{ flex: 1 }} /></View></Cartao> : null}
      {(tc.data?.servicos.length ?? 0) > 0 ? <Seletor rotulo="Serviço específico (opcional)" opcoes={servVis.map((x) => ({ id: x.id, rotulo: x.nome, sub: (tc.data?.categorias.find((c) => c.id === x.categoria_id)?.nome ?? '') + (x.garantia_dias ? ` · garantia ${x.garantia_dias} dias` : '') }))} valor={servicoAtual?.id ?? null} onChange={escolherServico} placeholder="Buscar serviço" testID="sel-servico" onNovo={() => router.push('/cadastros/servicos')} rotuloNovo="Cadastrar novo serviço" /> : null}
      <Secao titulo="Responsável e prazo" />
      {podeEscolher ? <>
        <Seletor rotulo="Técnico responsável" opcoes={profissionais.map((m) => ({ id: m.user_id, rotulo: m.eu ? `${m.nome} (você)` : m.nome, sub: [m.papel === 'proprietario' ? 'Administrador' : m.cargo].filter(Boolean).join(' · ') }))} valor={tecnicoAtual} onChange={(v) => setTecnico(v)} testID="sel-tecnico" />
        {tecnicoAtual !== euId ? <Botao titulo="Atribuir a mim" variante="secundario" onPress={() => setTecnico(euId)} testID="atribuir-a-mim" style={{ minHeight: 44 }} /> : null}
      </> : null}
      <Seletor rotulo="Prioridade" opcoes={PRIORIDADES.map((x) => ({ id: x.id, rotulo: x.n }))} valor={prio} onChange={(v) => setPrio(v ?? 'normal')} testID="sel-prio" />
      {tiposEmp.length > 1 ? <Seletor rotulo="Tipo de negócio" titulo="Tipo de negócio" opcoes={TIPOS_NEGOCIO.filter((x) => tiposEmp.includes(x.id)).map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipoNegocio} onChange={(v) => v && setTipoNeg(v)} testID="os-tipo-negocio" /> : null}
      {permiteHoraCorrida(tipoNegocio) ? <Seletor rotulo="Modalidade de cobrança" opcoes={[{ id: 'valor_fechado', rotulo: 'Valor fechado', sub: 'Preço combinado; lançamento manual de serviços' }, { id: 'hora_corrida', rotulo: 'Hora corrida', sub: 'Cobrança pelo tempo trabalhado' }]} valor={modalidade} onChange={(v) => setModalidade(v ?? 'valor_fechado')} testID="sel-modalidade" /> : null}
      <Secao titulo="Descrição" />
      <Campo rotulo="O que o cliente pediu? *" value={descricao} onChangeText={(v) => { setDescricao(v); setErroDesc(null); }} erro={erroDesc ?? undefined} multiline testID="os-desc" />
      <Campo rotulo="Defeito informado" value={defeito} onChangeText={setDefeito} multiline />
      {modEf === 'valor_fechado' && podeOrc ? <>
        <Secao titulo="Orçamento (opcional)" />
        <Texto muted>Você pode criar ou vincular um orçamento agora, ou seguir sem ele e criar depois.</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip rotulo="Continuar sem orçamento" ativo={orcOpc === 'sem'} onPress={() => { setOrcOpc('sem'); setOrcVinc(null); }} testID="orc-sem" />
          <Chip rotulo="Criar orçamento" ativo={orcOpc === 'criar'} onPress={() => { setOrcOpc('criar'); setOrcVinc(null); }} testID="orc-criar" />
          <Chip rotulo="Vincular orçamento existente" ativo={orcOpc === 'vincular'} onPress={() => setOrcOpc('vincular')} testID="orc-vincular" />
        </View>
        {orcOpc === 'vincular' ? (!clienteAtual ? <Texto muted>Escolha o cliente para ver os orçamentos dele.</Texto> : !(livres.data ?? []).length ? <Texto muted>Este cliente não tem orçamento livre para vincular. Você pode continuar sem orçamento.</Texto> :
          <Seletor rotulo="Orçamento do cliente" opcoes={(livres.data ?? []).map((o: any) => ({ id: o.id, rotulo: `Orçamento #${o.numero}`, sub: o.status }))} valor={orcVinc} onChange={setOrcVinc} placeholder="Escolher orçamento" testID="sel-orc-vinc" />) : null}
      </> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Abrir O.S." testID="abrir-os" onPress={abrir} carregando={criar.isPending} />
    </Tela>
  );
}
