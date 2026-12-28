import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useCliente } from '../../src/lib/queries/clientes';
import { useOsMutations, useTiposECategorias } from '../../src/lib/queries/os';
import { estaOnline } from '../../src/lib/outbox';
import { CampoCliente } from '../../src/components/CampoCliente';
import { Botao, Cabecalho, Campo, Cartao, Chip, Erro, Secao, Tela, Texto } from '../../src/components/ui';
import { SeletorMultiplo } from '../../src/components/SeletorMultiplo';
import { Seletor } from '../../src/components/Seletor';
import { useEquipe } from '../../src/lib/queries/equipe';
import { useSessao } from '../../src/lib/queries/sessao';
import { vale } from '../../src/lib/sugestoes';
import { supabase } from '../../src/lib/supabase';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal, Pressable, Text, View } from 'react-native';
import { EquipamentoClienteModal } from '../../src/components/EquipamentoClienteModal';
import { useCadastro, useSemearCadastros, useTiposAtivos, useVinculos } from '../../src/lib/queries/cadastros';
import { CaixaAcessorios } from '../../src/components/CaixaAcessorios';
import { useModelos } from '../../src/lib/queries/recebimento';
import { itensDoModelo } from '../../src/lib/recebimento';
import { guardarPreRec } from '../../src/lib/preRecebimento';
import { TIPOS_NEGOCIO, permiteHoraCorrida, tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { segDaCat } from '../../src/lib/categoriasSeg';

// Rascunho em memória: ao sair para cadastrar algo (ex.: novo serviço) e voltar, o que já foi preenchido não se perde.
type Rasc = { cliente: { id: string; nome: string } | null; equip: string | null; end: string | null; tipo: string | null; cat: string | null; prio: string; modalidade: string; servicoId: string | null; tipoNeg: string | null; descricao: string; defeito: string };
let rascunho: Rasc | null = null;

const PRIORIDADES = [{ id: 'baixa', n: 'Baixa' }, { id: 'normal', n: 'Normal' }, { id: 'alta', n: 'Alta' }, { id: 'urgente', n: 'Urgente' }];

export default function NovaOs() {
  const { cliente: pre0, copiar } = useLocalSearchParams<{ cliente?: string; copiar?: string }>();
  const pre = pre0;
  const pr = useCliente(pre);
  const r0 = pre || copiar ? null : rascunho;
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(r0?.cliente ?? null);
  const clienteAtual = cliente ?? (pr.data ? { id: pr.data.cliente.id, nome: pr.data.cliente.nome } : null);
  const [equip, setEquip] = useState<string | null>(r0?.equip ?? null); const [end, setEnd] = useState<string | null>(r0?.end ?? null);
  const [tipo, setTipo] = useState<string | null>(r0?.tipo ?? null); const [cat, setCat] = useState<string | null>(r0?.cat ?? null); const [prio, setPrio] = useState(r0?.prio ?? 'normal'); const [modalidade, setModalidade] = useState(r0?.modalidade ?? 'valor_fechado');
  const [servicoId, setServicoId] = useState<string | null>(r0?.servicoId ?? null); const [servExtras, setServExtras] = useState<string[]>([]); const [novo, setNovo] = useState<null | 'tipo' | 'categoria'>(null); const [nomeNovo, setNomeNovo] = useState(''); const [erroNovo, setErroNovo] = useState<string | null>(null); const qc = useQueryClient();
  const [descricao, setDescricao] = useState(r0?.descricao ?? ''); const [defeito, setDefeito] = useState(r0?.defeito ?? ''); const [erroCliente, setErroCliente] = useState<string | null>(null); const [erroDesc, setErroDesc] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const tc = useTiposECategorias(); const { criar } = useOsMutations();
  const { session, pode, empresa } = useSessao(); const eq = useEquipe(); const [tecnico, setTecnico] = useState<string | null>(null);
  const [avisoCopia, setAvisoCopia] = useState<string | null>(null);
  // Duplicar O.S.: copia só cliente e dados de abertura (equipamento, endereço, tipo, prioridade, modalidade, relato). Itens, serviço, diagnóstico, assinaturas, pagamentos e horas NÃO são copiados.
  React.useEffect(() => {
    if (!copiar) return; let vivo = true;
    void (async () => {
      const { data, error } = await supabase.from('ordens_servico').select('cliente_id,equipamento_id,endereco_id,tipo_id,prioridade,modalidade,descricao,numero,clientes(id,nome)').eq('id', copiar).maybeSingle();
      if (!vivo) return; if (error || !data) { setAvisoCopia('Não foi possível carregar os dados da O.S. original. Preencha a nova O.S. normalmente.'); return; }
      const d: any = data; if (d.clientes) setCliente({ id: d.clientes.id, nome: d.clientes.nome });
      setEquip(d.equipamento_id ?? null); setEnd(d.endereco_id ?? null); setTipo(d.tipo_id ?? null); setPrio(d.prioridade ?? 'normal'); setModalidade(d.modalidade ?? 'valor_fechado'); setDescricao(d.descricao ?? '');
      setAvisoCopia(`Dados de abertura copiados da O.S. ${String(d.numero).padStart(6, '0')}. Confira antes de salvar: itens, serviço e valores não foram copiados.`);
    })();
    return () => { vivo = false; };
  }, [copiar]);
  const profissionais = (eq.data ?? []).filter((m) => m.ativo && m.atende); const euId = session?.user.id ?? null;
  const tecnicoAtual = tecnico ?? (profissionais.length <= 1 ? euId : euId); // sozinho: ele mesmo; com equipe: padrão = eu, editável
  const podeEscolher = pode('os.ver_todas') && profissionais.length > 1;
  const cd = useCliente(clienteAtual?.id);
  const [novoEq, setNovoEq] = useState(false); const [histEq, setHistEq] = useState(false);
  const equipSel: any = (cd.data?.equipamentos ?? []).find((e: any) => e.id === equip) ?? null;
  const hist = useQuery({ queryKey: ['hist-eq', equip], enabled: !!equip && histEq, queryFn: async () => { const { data, error } = await supabase.from('ordens_servico').select('id,numero,status,criado_em,descricao').eq('equipamento_id', equip!).order('numero', { ascending: false }).limit(10); if (error) throw error; return data ?? []; } });
  function escolherEquip(id: string | null, recemCriado = false) {
    setEquip(id); setHistEq(false);
    const e: any = id ? (recemCriado ? { id } : (cd.data?.equipamentos ?? []).find((x: any) => x.id === id)) : null;
    if (!id) return;
    // recém-criado: os dados chegam após o refetch; o efeito abaixo completa
    if (e && e.tipo_equipamento_id) aplicarEquip(e);
  }
  function aplicarEquip(e: any) {
    setEqTipo(e.tipo_equipamento_id); setEqCat(e.categoria_equipamento_id ?? null); setEqMarca(e.marca ?? null); setEqModelo(e.modelo ?? null); setEqAc([]);
  }
  React.useEffect(() => { if (equipSel?.tipo_equipamento_id && eqTipo !== equipSel.tipo_equipamento_id) aplicarEquip(equipSel); }, [equipSel?.id, equipSel?.tipo_equipamento_id]);
  useSemearCadastros(); const modChk = useModelos(); const [extras, setExtras] = useState<{ cat: string | null; tipo: string | null }[]>([]);
  const catsEq = useCadastro('categorias_equipamento'); const tiposEq = useCadastro('tipos_equipamento'); const marcasEq = useCadastro('marcas_equipamento'); const modelosEq = useCadastro('modelos_equipamento'); const acCad = useCadastro('acessorios'); const vinc = useVinculos(); const { tipos: tiposAtivos } = useTiposAtivos();
  const [eqCat, setEqCat] = useState<string | null>(null); const [eqTipo, setEqTipo] = useState<string | null>(null); const [eqMarca, setEqMarca] = useState<string | null>(null); const [eqModelo, setEqModelo] = useState<string | null>(null); const [eqAc, setEqAc] = useState<string[]>([]); const [eqConf, setEqConf] = useState<null | { cat?: string | null; tipo?: string | null }>(null);
  const catsUnicas = (catsEq.data ?? []).filter((c) => segDaCat(c) === 'interna' && c.ativo && (tiposEq.data ?? []).some((x) => x.ativo && x.categoria_id === c.id));
  const [orcVinc, setOrcVinc] = useState<string | null>(null);
  const livres = useQuery({ queryKey: ['orcs-livres', clienteAtual?.id], enabled: !!clienteAtual, queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status').eq('cliente_id', clienteAtual!.id).eq('tipo', 'inicial').is('os_id', null).in('status', ['rascunho', 'enviado', 'visualizado', 'aprovado']).order('numero', { ascending: false }); if (error) throw error; return data ?? []; } });
  const tiposEmp = tiposDaEmpresa(empresa as any); const [tipoNeg, setTipoNeg] = useState<string | null>(r0?.tipoNeg ?? null); const tipoNegocio = tipoNeg && tiposEmp.includes(tipoNeg as any) ? tipoNeg : tiposEmp[0];
  // Categoria principal vem do cadastro da empresa: se só há uma ativa, ela é fixa e não é perguntada.
  // Serviços urbanos: categorias principais ativas da empresa (segmento urbano). Sem nenhuma ativa, usa o fluxo anterior até a empresa escolher.
  const urbCats = (catsEq.data ?? []).filter((c) => segDaCat(c) === 'urbano' && c.ativo); const modoUrbano = tipoNegocio === 'urbano' && urbCats.length > 0;
  const urbSemAtiva = tipoNegocio === 'urbano' && urbCats.length === 0 && (catsEq.data ?? []).some((c) => segDaCat(c) === 'urbano'); const comCat = tipoNegocio === 'interna' || modoUrbano;
  const catUnica = tipoNegocio === 'interna' && catsUnicas.length === 1 ? catsUnicas[0].id : modoUrbano && urbCats.length === 1 ? urbCats[0].id : null;
  React.useEffect(() => { if (catUnica && eqCat !== catUnica) setEqCat(catUnica); }, [catUnica, eqCat]);

  // tipo -> categoria -> serviço, filtrados pelo tipo de negócio da O.S.; troca de tipo de negócio limpa o que deixou de valer
  const estrito = tipoNegocio === 'interna';
  const tiposVis = (tc.data?.tipos ?? []).filter((x: any) => vale(x.segmentos, tipoNegocio) && (modoUrbano ? (!!eqCat && (x.categorias_ids ?? []).includes(eqCat) && (!eqTipo || (x.tipos_equipamento_ids ?? []).includes(eqTipo))) : (!estrito || (!!eqTipo && (x.tipos_equipamento_ids ?? []).includes(eqTipo) && (!eqCat || (x.categorias_ids ?? []).includes(eqCat))))));
  const catsVis = (tc.data?.categorias ?? []).filter((x) => vale(x.segmentos, tipoNegocio));
  const servVis = (tc.data?.servicos ?? []).filter((x: any) => vale(x.segmentos, tipoNegocio) && (modoUrbano ? (!!eqCat && !!tipo && (x.categorias_ids ?? []).includes(eqCat) && (!eqTipo || (x.tipos_equipamento_ids ?? []).includes(eqTipo)) && (x.tipos_ids ?? []).includes(tipo)) : estrito ? (!!eqTipo && !!tipo && (!eqCat || (x.categorias_ids ?? []).includes(eqCat)) && (x.tipos_equipamento_ids ?? []).includes(eqTipo) && (x.tipos_ids ?? []).includes(tipo)) : (!tipo || x.tipos_ids.length === 0 || x.tipos_ids.includes(tipo))));
  const tipoOk = tipo && tiposVis.some((x) => x.id === tipo) ? tipo : null; const catOk = cat && catsVis.some((x) => x.id === cat) ? cat : null;
  React.useEffect(() => { if ((estrito || modoUrbano) && servicoId && !servVis.some((x) => x.id === servicoId)) setServicoId(null); }, [estrito, modoUrbano, servicoId, servVis.map((x) => x.id).join(',')]);
  React.useEffect(() => { setServExtras((a) => { const n = a.filter((i) => i !== servicoId && servVis.some((x) => x.id === i)); return n.length === a.length ? a : n; }); }, [servicoId, servVis.map((x) => x.id).join(',')]);
  const servicoAtual = (tc.data?.servicos ?? []).find((x) => x.id === servicoId) ?? null;
  function escolherServico(id: string | null) {
    setServicoId(id); const sv = (tc.data?.servicos ?? []).find((x) => x.id === id); if (!sv) return;
    if (!descricao.trim()) setDescricao(sv.descricao?.trim() || sv.nome);
  }
  const tiposAtivosDaCat = (tiposEq.data ?? []).filter((x) => x.ativo && x.categoria_id === eqCat);
  async function criarNovo() {
    setErroNovo(null); if (!estaOnline()) return setErroNovo('Sem internet. Cadastrar um novo tipo precisa de conexão.'); const n = nomeNovo.trim(); if (n.length < 2) return setErroNovo('Informe o nome (mínimo 2 caracteres).');
    const tabela = 'tipos_atendimento';
    const { data, error } = await supabase.from(tabela).insert({ empresa_id: empresa!.id, nome: n, segmentos: [tipoNegocio], ...(tipoNegocio === 'interna' ? { categorias_ids: eqCat ? [eqCat] : [], tipos_equipamento_ids: eqTipo ? [eqTipo] : [] } : modoUrbano ? { categorias_ids: [eqCat], tipos_equipamento_ids: eqTipo ? [eqTipo] : tiposAtivosDaCat.map((x) => x.id) } : {}) }).select('id').single();
    if (error) return setErroNovo(error.code === '23505' ? 'Já existe um cadastro com esse nome.' : 'Sem permissão para cadastrar. Peça a quem gerencia o negócio.');
    await qc.invalidateQueries({ queryKey: ['tipos-cat'] }); setTipo(data.id); setNovo(null); setNomeNovo('');
  }

  React.useEffect(() => { rascunho = { cliente, equip, end, tipo, cat, prio, modalidade, servicoId, tipoNeg, descricao, defeito }; }, [cliente, equip, end, tipo, cat, prio, modalidade, servicoId, tipoNeg, descricao, defeito]);
  const enviando = React.useRef(false); const modEf = tipoNegocio === 'agro' ? 'hora_corrida' : permiteHoraCorrida(tipoNegocio) ? modalidade : 'valor_fechado'; const podeOrc = pode('orcamento.criar');
  async function abrir() {
    if (enviando.current) return; setErro(null); setErroCliente(null); setErroDesc(null);
    if (!clienteAtual) return setErroCliente('Escolha o cliente.');
    if (!descricao.trim()) return setErroDesc('Descreva o que o cliente pediu.');
    if (modoUrbano && !eqCat) return setErro('Escolha a categoria principal do atendimento.');
    const servExtrasItens = servExtras.map((sid) => (tc.data?.servicos ?? []).find((x) => x.id === sid)).filter((x): x is NonNullable<typeof x> => !!x).map((x: any) => ({ tipo: 'servico', descricao: x.nome, qtd: 1, valor_unit: Number(x.valor_padrao ?? 0), custo_unit: Number(x.custo_estimado ?? 0) }));
    if (!estaOnline() && ((modEf === 'valor_fechado' && orcVinc) || tipoNegocio === 'interna')) return setErro('Esta O.S. (com orçamento vinculado ou recebimento de equipamento) precisa de internet para ser aberta.');
    enviando.current = true;
    try {
      const { id, naFila } = await criar.mutateAsync({ cliente_id: clienteAtual.id, equipamento_id: equip, endereco_id: end, tecnico_id: tecnicoAtual, tipo_id: tipoOk, categoria_id: null, servico_id: servicoAtual?.id ?? null, ...(modoUrbano ? { categoria_equipamento_id: eqCat, tipo_equipamento_id: eqTipo ?? null, equip_marca: eqMarca ?? null, equip_modelo: eqModelo ?? null } : {}), garantia_dias: servicoAtual?.garantia_dias || undefined, prioridade: prio, modalidade: modEf, tipo_negocio: tipoNegocio, descricao: descricao.trim(), defeito: defeito.trim() || null, _clienteNome: (clienteAtual as any).nome, _extras: servExtrasItens } as any);
      rascunho = null;
      if (naFila) { router.replace('/(tabs)/os'); return; }
      if (modEf === 'valor_fechado' && orcVinc) {
        await supabase.rpc('os_vincular_orcamento', { p_os: id, p_orc: orcVinc });
      }
      if (tipoNegocio === 'interna' && eqTipo) {
        const lista = (vinc.data ?? []).filter((v) => v.tipo_id === eqTipo).sort((a, b) => a.ordem - b.ordem).map((v) => (acCad.data ?? []).find((x) => x.id === v.acessorio_id)).filter((x): x is NonNullable<typeof x> => !!x && x.ativo);
        guardarPreRec({ osId: id, cat: eqCat, tipo: (tiposEq.data ?? []).find((x) => x.id === eqTipo)?.nome ?? '', marca: eqMarca, modelo: eqModelo, acessorios: lista.filter((a) => eqAc.includes(a.id)).map((a) => ({ id: a.id, nome: a.nome, qtd: 1 })) });
      }
      if (tipoNegocio === 'interna' && eqTipo && extras.some((x) => x.tipo)) {
        const rows = extras.filter((x) => x.tipo).map((x, i) => { const nome = (tiposEq.data ?? []).find((t) => t.id === x.tipo)?.nome ?? ''; return { empresa_id: empresa!.id, os_id: id, ordem: i + 1, tipo_equipamento: nome, itens: itensDoModelo(modChk.data?.mapa[nome] ?? []) }; }).filter((r) => r.tipo_equipamento);
        if (rows.length) await supabase.from('os_equipamentos_extra').insert(rows);
      }
      router.replace(`/os/${id}`);
    } catch (e: any) { setErro(e.message); enviando.current = false; }
  }
  const catDoEquip = (e: any) => e.categoria_equipamento_id ?? (tiposEq.data ?? []).find((x) => x.id === e.tipo_equipamento_id)?.categoria_id ?? (catsEq.data ?? []).find((c) => c.nome === e.categoria)?.id ?? null;
  const equipsDoCliente = (cd.data?.equipamentos ?? []).filter((e: any) => !comCat || !eqCat || catDoEquip(e) === eqCat);
  // Categoria principal → tipo → marca → modelo → atendimento → serviço: cada nível só oferece o que está vinculado ao anterior.
  const catsOk = (catsEq.data ?? []).filter((c) => segDaCat(c) === 'interna' && c.ativo && tiposAtivos.some((x) => x.categoria_id === c.id));
  const tiposDaCat = tiposAtivos.filter((x) => !catsOk.length || x.categoria_id === eqCat);
  const marcasDaCat = (marcasEq.data ?? []).filter((x) => x.ativo && x.categoria_id === eqCat && !!eqTipo && ((x as any).tipos_ids ?? []).includes(eqTipo)); const marcaId = marcasDaCat.find((x) => x.nome === eqMarca)?.id ?? null;
  const [marcaModal, setMarcaModal] = useState(false); const [marcaNome, setMarcaNome] = useState(''); const [marcaErro, setMarcaErro] = useState<string | null>(null); const [marcaSalvando, setMarcaSalvando] = useState(false);
  const norm = (t: string) => t.trim().replace(/\s+/g, ' ').toLowerCase();
  async function salvarMarca() {
    const nome = marcaNome.trim().replace(/\s+/g, ' '); setMarcaErro(null);
    if (nome.length < 2) return setMarcaErro('Informe o nome da marca.'); if (!eqCat || !eqTipo || !empresa) return setMarcaErro('Escolha a categoria e o tipo de equipamento primeiro.');
    setMarcaSalvando(true);
    try {
      // evita duplicidade: reaproveita a marca existente na categoria (vinculando ao tipo, se preciso)
      const existente = (marcasEq.data ?? []).find((x) => x.categoria_id === eqCat && norm(x.nome) === norm(nome));
      if (existente) {
        const tipos: string[] = (existente as any).tipos_ids ?? []; const { error } = await supabase.from('marcas_equipamento').update({ ativo: true, tipos_ids: tipos.includes(eqTipo) ? tipos : [...tipos, eqTipo] }).eq('id', existente.id); if (error) throw error;
        setEqMarca(existente.nome);
      } else {
        const { error } = await supabase.from('marcas_equipamento').insert({ empresa_id: empresa.id, nome, categoria_id: eqCat, tipos_ids: [eqTipo] }); if (error) throw error;
        setEqMarca(nome);
      }
      setEqModelo(null); await qc.invalidateQueries({ queryKey: ['cad'] }); setMarcaModal(false); setMarcaNome('');
    } catch (e: any) { setMarcaErro(e?.code === '42501' ? 'Você não tem permissão para cadastrar marcas.' : e?.code === '23505' ? 'Essa marca já está cadastrada.' : 'Não foi possível salvar a marca. Tente novamente.'); }
    setMarcaSalvando(false);
  }
  type Rap = 'marca' | 'modelo' | 'equip' | 'servico'; const [rapKind, setRapKind] = useState<Rap>('marca');
  const TIT_RAP: Record<Rap, string> = { marca: 'Adicionar marca', modelo: 'Adicionar modelo', equip: 'Adicionar equipamento ou instalação', servico: 'Adicionar serviço' }; const ROT_RAP: Record<Rap, string> = { marca: 'Nome da marca', modelo: 'Nome do modelo', equip: 'Nome do equipamento ou instalação', servico: 'Nome do serviço' };
  const abrirRapido = (k: Rap) => { setRapKind(k); setMarcaNome(''); setMarcaErro(null); setMarcaModal(true); };
  const msgRap = (e: any, o: string) => (e?.code === '42501' ? `Você não tem permissão para cadastrar ${o}.` : e?.code === '23505' ? 'Esse registro já está cadastrado.' : `Não foi possível salvar. Tente novamente.`);
  async function salvarModelo() {
    const nome = marcaNome.trim().replace(/\s+/g, ' '); setMarcaErro(null); if (nome.length < 1) return setMarcaErro('Informe o nome do modelo.'); if (!marcaId || !empresa) return setMarcaErro('Escolha a marca primeiro.');
    setMarcaSalvando(true);
    try {
      const ex = (modelosEq.data ?? []).find((x) => x.marca_id === marcaId && norm(x.nome) === norm(nome));
      if (ex) { if (!ex.ativo) { const { error } = await supabase.from('modelos_equipamento').update({ ativo: true }).eq('id', ex.id); if (error) throw error; } setEqModelo(ex.nome); }
      else { const { error } = await supabase.from('modelos_equipamento').insert({ empresa_id: empresa.id, marca_id: marcaId, nome }); if (error) throw error; setEqModelo(nome); }
      await qc.invalidateQueries({ queryKey: ['cad'] }); setMarcaModal(false);
    } catch (e: any) { setMarcaErro(msgRap(e, 'modelos')); }
    setMarcaSalvando(false);
  }
  async function salvarEquipRapido() {
    const nome = marcaNome.trim().replace(/\s+/g, ' '); setMarcaErro(null); if (nome.length < 2) return setMarcaErro('Informe o nome (mínimo 2 caracteres).'); if (!eqCat || !empresa) return setMarcaErro('Escolha a categoria principal primeiro.');
    setMarcaSalvando(true);
    try {
      const ex = (tiposEq.data ?? []).find((x) => norm(x.nome) === norm(nome));
      if (ex && ex.categoria_id !== eqCat) throw Object.assign(new Error('outra'), { code: 'outra' });
      let id = ex?.id;
      if (ex) { if (!ex.ativo) { const { error } = await supabase.from('tipos_equipamento').update({ ativo: true }).eq('id', ex.id); if (error) throw error; } }
      else { const { data, error } = await supabase.from('tipos_equipamento').insert({ empresa_id: empresa.id, nome, categoria_id: eqCat, ordem: 100 + (tiposAtivosDaCat.length) }).select('id').single(); if (error) throw error; id = data.id; await supabase.rpc('vincular_tipo_equipamento', { p_tipo: id }); }
      await qc.invalidateQueries({ queryKey: ['cad'] }); await qc.invalidateQueries({ queryKey: ['tipos-cat'] }); await qc.invalidateQueries({ queryKey: ['estrutura-cat'] }); setEqTipo(id!); setMarcaModal(false);
    } catch (e: any) { setMarcaErro(e?.code === 'outra' ? 'Já existe um equipamento com esse nome em outra categoria.' : msgRap(e, 'equipamentos')); }
    setMarcaSalvando(false);
  }
  async function salvarServicoRapido() {
    const nome = marcaNome.trim().replace(/\s+/g, ' '); setMarcaErro(null); if (nome.length < 2) return setMarcaErro('Informe o nome (mínimo 2 caracteres).'); if (!eqCat || !tipoOk || !empresa) return setMarcaErro('Escolha a categoria e o tipo de atendimento primeiro.');
    setMarcaSalvando(true);
    try {
      const eqs = eqTipo ? [eqTipo] : tiposAtivosDaCat.map((x) => x.id); const un = (a: string[] | undefined, b: string[]) => Array.from(new Set([...(a ?? []), ...b]));
      const ex: any = (tc.data?.servicos ?? []).find((x) => norm(x.nome) === norm(nome)); let id = ex?.id as string | undefined;
      if (ex) { const { error } = await supabase.from('servicos_catalogo').update({ ativo: true, categorias_ids: un(ex.categorias_ids, [eqCat]), tipos_equipamento_ids: un(ex.tipos_equipamento_ids, eqs), tipos_ids: un(ex.tipos_ids, [tipoOk]), segmentos: un(ex.segmentos, ['urbano']) }).eq('id', ex.id); if (error) throw error; }
      else { const { data, error } = await supabase.from('servicos_catalogo').insert({ empresa_id: empresa.id, nome, categoria_id: tc.data?.categorias?.[0]?.id ?? null, categorias_ids: [eqCat], tipos_equipamento_ids: eqs, tipos_ids: [tipoOk], segmentos: ['urbano'], unidade: 'servico', valor_padrao: 0 }).select('id').single(); if (error) throw error; id = data.id; }
      await qc.invalidateQueries({ queryKey: ['tipos-cat'] }); await qc.invalidateQueries({ queryKey: ['estrutura-cat'] }); setServicoId(id!); setMarcaModal(false);
    } catch (e: any) { setMarcaErro(msgRap(e, 'serviços')); }
    setMarcaSalvando(false);
  }
  const salvarRapido = () => (rapKind === 'marca' ? salvarMarca() : rapKind === 'modelo' ? salvarModelo() : rapKind === 'equip' ? salvarEquipRapido() : salvarServicoRapido());
  const modelosDaMarca = (modelosEq.data ?? []).filter((x) => x.ativo && x.marca_id === marcaId);
  const acLista = !eqTipo ? [] : (vinc.data ?? []).filter((v) => v.tipo_id === eqTipo).sort((a, b) => a.ordem - b.ordem).map((v) => (acCad.data ?? []).find((x) => x.id === v.acessorio_id)).filter((x): x is NonNullable<typeof x> => !!x && x.ativo);
  const tipo_ = tipo; const trocar = (cat: string | null | undefined, tipo: string | null | undefined, forcar = false) => {
    if (!forcar && (eqAc.length || eqMarca || eqModelo || tipo_ || servicoId || (cat !== undefined && equip))) return setEqConf({ cat, tipo });
    if (cat !== undefined) { setEqCat(cat); setEqTipo(null); setEquip(null); } if (tipo !== undefined) setEqTipo(tipo);
    setServicoId(null); setServExtras([]); setTipo(null);
    setEqMarca(null); setEqModelo(null); setEqAc([]); setEqConf(null);
  };
  return (
    <Tela colunas>
      <Cabecalho titulo="Nova O.S." />
      {avisoCopia ? <Texto muted testID="aviso-copia">{avisoCopia}</Texto> : null}
      <Secao titulo="Atendimento" />
      <CampoCliente valor={clienteAtual} onChange={(c) => { setCliente(c); setEquip(null); setEnd(null); setErroCliente(null); setEqCat(null); setEqTipo(null); setEqMarca(null); setEqModelo(null); setEqAc([]); setHistEq(false); }} />
      {erroCliente ? <Erro mensagem={erroCliente} /> : null}
      {clienteAtual && ((tipoNegocio === 'interna' && catsOk.length >= 1) || modoUrbano) ? (() => { const lista = modoUrbano ? urbCats : catsOk; return catUnica ? <View testID="os-eq-categoria" style={{ gap: 2 }}><Texto muted>Categoria principal</Texto><Texto style={{ fontWeight: '800' }}>{lista.find((c) => c.id === catUnica)?.nome ?? ''}</Texto></View> : <Seletor rotulo="Categoria principal" titulo="Categoria principal" opcoes={lista.map((c) => ({ id: c.id, rotulo: c.nome }))} valor={eqCat} onChange={(v) => { if (v !== eqCat) trocar(v, null); }} placeholder="Selecionar categoria" testID="os-eq-categoria" />; })() : null}
      {urbSemAtiva && pode('config.editar') ? <Cartao testID="urb-sem-categoria"><Texto>Escolha as categorias de serviço da sua empresa para liberar os filtros automáticos (equipamentos, marcas, atendimentos e serviços).</Texto><Botao titulo="Escolher categorias" variante="secundario" onPress={() => router.push('/cadastros/categorias' as any)} testID="urb-ir-categorias" /></Cartao> : null}
      {clienteAtual && (!comCat || (tipoNegocio === 'interna' && !catsOk.length) || eqCat) ? <>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <View style={{ flex: 1 }}><Seletor rotulo="Equipamento do cliente" opcoes={equipsDoCliente.map((e: any) => ({ id: e.id, rotulo: e.nome, sub: [e.marca, e.modelo, e.serie].filter(Boolean).join(' · ') }))} valor={equip} onChange={escolherEquip} placeholder={equipsDoCliente.length ? 'Selecionar equipamento' : 'Nenhum equipamento cadastrado'} testID="sel-equip" /></View>
          <Pressable onPress={() => setNovoEq(true)} accessibilityRole="button" accessibilityLabel="Cadastrar novo equipamento" testID="eq-mais" style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center', marginBottom: 2 }}><Text style={{ color: '#FFFFFF', fontSize: 28, fontWeight: '800', lineHeight: 30 }}>+</Text></Pressable>
        </View>
        {equipSel ? <Cartao testID="equip-resumo">
          <Texto style={{ fontWeight: '800' }}>{equipSel.nome}</Texto>
          <Texto muted>{[tiposEq.data?.find((x) => x.id === equipSel.tipo_equipamento_id)?.nome, equipSel.marca, equipSel.modelo].filter(Boolean).join(' · ') || 'Sem detalhes'}{equipSel.serie ? ` · Série ${equipSel.serie}` : ''}</Texto>
          <Pressable onPress={() => setHistEq((v) => !v)} accessibilityRole="button" testID="equip-historico" style={{ minHeight: 40, justifyContent: 'center' }}><Text style={{ color: '#16A34A', fontWeight: '700' }}>{histEq ? 'Ocultar histórico de atendimentos' : 'Ver histórico de atendimentos'}</Text></Pressable>
          {histEq ? (hist.isLoading ? <Texto muted>Carregando…</Texto> : (hist.data ?? []).length ? (hist.data ?? []).map((h: any) => <Texto key={h.id} muted>O.S. #{h.numero} · {new Date(h.criado_em).toLocaleDateString('pt-BR')} · {h.status}{h.descricao ? ` · ${h.descricao}` : ''}</Texto>) : <Texto muted>Nenhum atendimento anterior deste equipamento.</Texto>) : null}
        </Cartao> : null}
        <EquipamentoClienteModal categoriaInicial={comCat ? eqCat : null} clienteId={clienteAtual.id} aberto={novoEq} onFechar={() => setNovoEq(false)} onSalvo={async (id) => { setNovoEq(false); await qc.invalidateQueries({ queryKey: ['cliente', clienteAtual.id] }); await cd.refetch(); escolherEquip(id, true); }} />
      </> : null}
      {cd.data?.enderecos.length ? <Seletor rotulo="Endereço do atendimento" opcoes={cd.data.enderecos.map((e: any) => ({ id: e.id, rotulo: e.rotulo || e.logradouro || 'Endereço', sub: e.logradouro }))} valor={end} onChange={setEnd} placeholder="Selecionar endereço" /> : null}
      {tipoNegocio === 'interna' ? <>
          <Secao titulo="Identificação do equipamento" />
          {!equipSel?.tipo_equipamento_id ? <>
          <Seletor rotulo="Tipo de equipamento" titulo="Tipo de equipamento" opcoes={tiposDaCat.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={eqTipo} onChange={(v) => { if (v !== eqTipo) trocar(undefined, v); }} placeholder={catsOk.length && !eqCat ? 'Escolha a categoria primeiro' : 'Selecionar equipamento'} testID="os-eq-tipo" />
          {eqConf ? <Cartao testID="os-eq-confirma"><Texto>Trocar a seleção vai limpar equipamento, marca, modelo, acessórios, tipo de atendimento e serviço já escolhidos. Continuar?</Texto>
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setEqConf(null)} style={{ flex: 1 }} /><Botao titulo="Trocar" onPress={() => trocar(eqConf.cat, eqConf.tipo, true)} testID="os-eq-confirmar" style={{ flex: 1 }} /></View></Cartao> : null}
          {eqTipo && (marcasDaCat.length || pode('config.editar')) ? <Seletor rotulo="Marca (opcional)" titulo="Marca" opcoes={marcasDaCat.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={eqMarca} onChange={(v) => { setEqMarca(v); setEqModelo(null); }} placeholder="Não informar" testID="os-eq-marca" onNovo={pode('config.editar') ? () => abrirRapido('marca') : undefined} rotuloNovo="+ Adicionar marca" /> : null}
          {eqTipo && eqMarca && modelosDaMarca.length ? <Seletor rotulo="Modelo (opcional)" titulo="Modelo" opcoes={modelosDaMarca.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={eqModelo} onChange={setEqModelo} placeholder="Não informar" testID="os-eq-modelo" /> : null}
          </> : null}
          {eqTipo && acLista.length ? <><CaixaAcessorios lista={acLista} sel={eqAc} onChange={setEqAc} /><Texto muted>O checklist deste equipamento e os detalhes do recebimento abrem logo após criar a O.S.</Texto></> : null}
          {eqTipo ? <>
            {extras.map((x, i) => (
              <Cartao key={i} testID={`os-eq-extra-${i}`}>
                <Texto style={{ fontWeight: '700' }}>Equipamento {i + 2}</Texto>
                {catsOk.length ? <Seletor rotulo="Categoria" titulo="Categoria" opcoes={catsOk.map((c) => ({ id: c.id, rotulo: c.nome }))} valor={x.cat} onChange={(v) => setExtras((l) => l.map((y, k) => (k === i ? { cat: v, tipo: null } : y)))} placeholder="Selecionar categoria" testID={`os-eq-extra-cat-${i}`} /> : null}
                <Seletor rotulo="Tipo de equipamento" titulo="Tipo de equipamento" opcoes={tiposAtivos.filter((t) => !catsOk.length || t.categoria_id === x.cat).map((t) => ({ id: t.id, rotulo: t.nome }))} valor={x.tipo} onChange={(v) => setExtras((l) => l.map((y, k) => (k === i ? { ...y, tipo: v } : y)))} placeholder={catsOk.length && !x.cat ? 'Escolha a categoria primeiro' : 'Selecionar equipamento'} testID={`os-eq-extra-tipo-${i}`} />
                <Botao titulo="Remover" variante="secundario" onPress={() => setExtras((l) => l.filter((_, k) => k !== i))} />
              </Cartao>))}
            <Botao titulo="+ Adicionar outro equipamento" variante="secundario" onPress={() => setExtras((l) => [...l, { cat: null, tipo: null }])} testID="os-eq-adicionar" />
            {extras.length ? <Texto muted>Os acessórios e o checklist dos demais equipamentos são completados na própria O.S.</Texto> : null}
          </> : null}
        </> : null}
      {modoUrbano && eqCat ? <>
        <Secao titulo="Equipamento ou instalação" />
        {!equipSel?.tipo_equipamento_id ? <>
          <Seletor rotulo="Equipamento ou instalação (opcional)" titulo="Equipamento ou instalação" opcoes={tiposAtivosDaCat.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={eqTipo} onChange={(v) => { if (v !== eqTipo) trocar(undefined, v); }} placeholder="Não informar" testID="os-eq-tipo" onNovo={pode('config.editar') ? () => abrirRapido('equip') : undefined} rotuloNovo="+ Adicionar equipamento ou instalação" />
          {eqConf ? <Cartao testID="os-eq-confirma"><Texto>Trocar a seleção vai limpar marca, modelo, tipo de atendimento e serviço já escolhidos. Continuar?</Texto>
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setEqConf(null)} style={{ flex: 1 }} /><Botao titulo="Trocar" onPress={() => trocar(eqConf.cat, eqConf.tipo, true)} testID="os-eq-confirmar" style={{ flex: 1 }} /></View></Cartao> : null}
          {eqTipo && (marcasDaCat.length || pode('config.editar')) ? <Seletor rotulo="Marca (opcional)" titulo="Marca" opcoes={marcasDaCat.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={eqMarca} onChange={(v) => { setEqMarca(v); setEqModelo(null); }} placeholder="Não informar" testID="os-eq-marca" onNovo={pode('config.editar') ? () => abrirRapido('marca') : undefined} rotuloNovo="+ Adicionar marca" /> : null}
          {eqTipo && eqMarca && (modelosDaMarca.length || pode('config.editar')) ? <Seletor rotulo="Modelo (opcional)" titulo="Modelo" opcoes={modelosDaMarca.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={eqModelo} onChange={setEqModelo} placeholder="Não informar" testID="os-eq-modelo" onNovo={pode('config.editar') ? () => abrirRapido('modelo') : undefined} rotuloNovo="+ Adicionar modelo" /> : null}
        </> : <Texto muted>Usando o equipamento do cliente selecionado acima.</Texto>}
      </> : null}
      <Secao titulo="Classificação" />
      <Seletor rotulo="Tipo de atendimento" opcoes={tiposVis.map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipoOk} onChange={(v) => { setTipo(v); setServicoId(null); }} placeholder={estrito && !eqTipo ? 'Escolha o equipamento primeiro' : modoUrbano && !eqCat ? 'Escolha a categoria primeiro' : 'Selecionar tipo'} carregando={tc.isLoading} testID="sel-tipo" onNovo={() => { setNovo('tipo'); setNomeNovo(''); setErroNovo(null); }} rotuloNovo="Cadastrar novo tipo" />
      {novo ? <Cartao><Campo rotulo={novo === 'tipo' ? 'Novo tipo de atendimento' : 'Nova categoria'} value={nomeNovo} onChangeText={setNomeNovo} testID="novo-nome" />{erroNovo ? <Erro mensagem={erroNovo} /> : null}<View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Salvar e usar" onPress={criarNovo} testID="novo-salvar" style={{ flex: 1 }} /><Botao titulo="Cancelar" variante="secundario" onPress={() => setNovo(null)} style={{ flex: 1 }} /></View></Cartao> : null}
      {((estrito ? !!tipoOk : !!eqTipo) && (tc.data?.servicos.length ?? 0) > 0 && servVis.length === 0) || (estrito && eqTipo && !tc.isLoading && tiposVis.length === 0) ? (
        <View style={{ gap: 6 }}><Texto muted>Nenhum registro vinculado a este equipamento.</Texto>
          {pode('config.editar') ? <Botao titulo="Vincular em Cadastros" variante="secundario" testID="os-ir-cadastros" onPress={() => router.push({ pathname: '/cadastros/equipamentos' as any, params: eqCat ? { cat: eqCat } : {} })} /> : null}</View>) : null}
      {(tc.data?.servicos.length ?? 0) > 0 && servVis.length > 0 ? <Seletor rotulo="Serviço específico (opcional)" opcoes={servVis.map((x) => ({ id: x.id, rotulo: x.nome, sub: x.garantia_dias ? `Garantia de ${x.garantia_dias} dias` : undefined }))} valor={servicoAtual?.id ?? null} onChange={escolherServico} placeholder="Buscar serviço" testID="sel-servico" onNovo={() => router.push('/cadastros/servicos')} rotuloNovo="Cadastrar novo serviço" /> : null}
      {servicoAtual && servVis.length > 1 ? (
        <SeletorMultiplo rotulo="Outros serviços desta O.S. (opcional)" titulo="Outros serviços desta O.S." opcoes={servVis.filter((x) => x.id !== servicoAtual.id).map((x) => ({ id: x.id, rotulo: x.nome, sub: x.garantia_dias ? `Garantia de ${x.garantia_dias} dias` : undefined }))} valor={servExtras} onChange={setServExtras} testID="os-serv-extras" />
      ) : null}
      <Secao titulo="Responsável e prazo" />
      {podeEscolher ? <>
        <Seletor rotulo="Técnico responsável" opcoes={profissionais.map((m) => ({ id: m.user_id, rotulo: m.eu ? `${m.nome} (você)` : m.nome, sub: [m.papel === 'proprietario' ? 'Administrador' : m.cargo].filter(Boolean).join(' · ') }))} valor={tecnicoAtual} onChange={(v) => setTecnico(v)} testID="sel-tecnico" />
        {tecnicoAtual !== euId ? <Botao titulo="Atribuir a mim" variante="secundario" onPress={() => setTecnico(euId)} testID="atribuir-a-mim" style={{ minHeight: 44 }} /> : null}
      </> : null}
      <Seletor rotulo="Prioridade" opcoes={PRIORIDADES.map((x) => ({ id: x.id, rotulo: x.n }))} valor={prio} onChange={(v) => setPrio(v ?? 'normal')} testID="sel-prio" />
      {tiposEmp.length > 1 ? <Seletor rotulo="Tipo de negócio" titulo="Tipo de negócio" opcoes={TIPOS_NEGOCIO.filter((x) => tiposEmp.includes(x.id)).map((x) => ({ id: x.id, rotulo: x.nome }))} valor={tipoNegocio} onChange={(v) => v && setTipoNeg(v)} testID="os-tipo-negocio" /> : null}
      {permiteHoraCorrida(tipoNegocio) && tipoNegocio !== 'agro' ? <Seletor rotulo="Modalidade de cobrança" opcoes={[{ id: 'valor_fechado', rotulo: 'Valor fechado', sub: 'Preço combinado; lançamento manual de serviços' }, { id: 'hora_corrida', rotulo: 'Hora corrida', sub: 'Cobrança pelo tempo trabalhado' }]} valor={modalidade} onChange={(v) => setModalidade(v ?? 'valor_fechado')} testID="sel-modalidade" /> : null}
      <Secao titulo="Descrição" />
      <Campo rotulo="O que o cliente pediu? *" value={descricao} onChangeText={(v) => { setDescricao(v); setErroDesc(null); }} erro={erroDesc ?? undefined} multiline testID="os-desc" />
      <Campo rotulo="Defeito informado" value={defeito} onChangeText={setDefeito} multiline />
      {modEf === 'valor_fechado' && podeOrc && clienteAtual && (livres.data ?? []).length ? <Seletor rotulo="Vincular orçamento existente (opcional)" titulo="Orçamento do cliente" opcoes={(livres.data ?? []).map((o: any) => ({ id: o.id, rotulo: `Orçamento #${o.numero}`, sub: o.status }))} valor={orcVinc} onChange={setOrcVinc} placeholder="Não vincular" testID="sel-orc-vinc" /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Abrir O.S." testID="abrir-os" onPress={abrir} carregando={criar.isPending} />
      <Modal visible={marcaModal} transparent animationType="fade" onRequestClose={() => setMarcaModal(false)}><View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 }}><Cartao testID="modal-marca"><Texto style={{ fontWeight: '800', fontSize: 18 }}>{TIT_RAP[rapKind]}</Texto><Campo rotulo={ROT_RAP[rapKind]} value={marcaNome} onChangeText={setMarcaNome} autoFocus testID="marca-nome" />{marcaErro ? <Erro mensagem={marcaErro} /> : null}<View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setMarcaModal(false)} style={{ flex: 1 }} testID="marca-cancelar" /><Botao titulo="Salvar" onPress={salvarRapido} carregando={marcaSalvando} style={{ flex: 1 }} testID="marca-salvar" /></View></Cartao></View></Modal>
    </Tela>
  );
}
