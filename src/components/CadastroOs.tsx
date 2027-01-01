import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { CampoCliente } from './CampoCliente';
import { Seletor } from './Seletor';
import { Campo, Cartao, Erro, Secao, Texto } from './ui';
import { useCliente } from '../lib/queries/clientes';
import { useTiposECategorias } from '../lib/queries/os';
import { useCadastro } from '../lib/queries/cadastros';
import { useEquipe } from '../lib/queries/equipe';
import { useSessao } from '../lib/queries/sessao';
import { vale } from '../lib/sugestoes';

const PRIORIDADES = [{ id: 'baixa', rotulo: 'Baixa' }, { id: 'normal', rotulo: 'Normal' }, { id: 'alta', rotulo: 'Alta' }, { id: 'urgente', rotulo: 'Urgente' }];

/**
 * Aba "Cadastro" da O.S.: os mesmos dados informados na abertura (nova O.S.), sempre disponíveis para consulta e correção.
 * Salva na própria O.S. (mesmo registro), sem criar cliente, equipamento ou O.S. novos. `children` recebe a modalidade de cobrança.
 */
export function CadastroOs({ os, editavel, salvar, registrar, children }: {
  os: any; editavel: boolean; salvar: (campos: Record<string, unknown>) => Promise<void>;
  registrar: (fn: (() => Promise<void>) | null) => void; children?: React.ReactNode;
}) {
  const { pode, session } = useSessao() as any; const tc = useTiposECategorias(); const eq = useEquipe();
  const marcasEq = useCadastro('marcas_equipamento'); const modelosEq = useCadastro('modelos_equipamento'); const tiposEq = useCadastro('tipos_equipamento'); const catsEq = useCadastro('categorias_equipamento');
  const podeEditar = editavel && pode('os.editar');
  const bloqueiaCliente = !podeEditar || !!os.assinatura_cliente_path || !!os.orcamento_id;
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(os.clientes ? { id: os.clientes.id ?? os.cliente_id, nome: os.clientes.nome } : { id: os.cliente_id, nome: '—' });
  const [equip, setEquip] = useState<string | null>(os.equipamento_id ?? null); const [end, setEnd] = useState<string | null>(os.endereco_id ?? null);
  const [tipo, setTipo] = useState<string | null>(os.tipo_id ?? null); const [prio, setPrio] = useState<string>(os.prioridade ?? 'normal');
  const [tecnico, setTecnico] = useState<string | null>(os.tecnico_id ?? null);
  const [descricao, setDescricao] = useState<string>(os.descricao ?? ''); const [defeito, setDefeito] = useState<string>(os.defeito ?? '');
  const [marca, setMarca] = useState<string | null>(os.equip_marca ?? null); const [modelo, setModelo] = useState<string | null>(os.equip_modelo ?? null);
  const [erro, setErro] = useState<string | null>(null);
  const cd = useCliente(cliente?.id);
  const interna = os.tipo_negocio === 'interna'; const catEq: string | null = os.categoria_equipamento_id ?? null; const tipoEq: string | null = os.tipo_equipamento_id ?? null;
  const comEquipDetalhe = !!tipoEq;
  const profissionais = (eq.data ?? []).filter((m: any) => m.ativo && m.atende);
  const podeTecnico = podeEditar && pode('os.ver_todas') && profissionais.length > 1;

  const tipos = useMemo(() => (tc.data?.tipos ?? []).filter((x: any) => x.id === os.tipo_id || (vale(x.segmentos, os.tipo_negocio)
    && (!catEq || (x.categorias_ids ?? []).length === 0 || (x.categorias_ids ?? []).includes(catEq))
    && (!tipoEq || (x.tipos_equipamento_ids ?? []).length === 0 || (x.tipos_equipamento_ids ?? []).includes(tipoEq)))), [tc.data, os.tipo_id, os.tipo_negocio, catEq, tipoEq]);
  const marcas = (marcasEq.data ?? []).filter((x: any) => x.ativo && (!catEq || x.categoria_id === catEq) && (!tipoEq || ((x as any).tipos_ids ?? []).includes(tipoEq)));
  const marcaId = marcas.find((x: any) => x.nome === marca)?.id ?? null; const modelos = (modelosEq.data ?? []).filter((x: any) => x.ativo && x.marca_id === marcaId);
  const nomeTipoEq = (tiposEq.data ?? []).find((x: any) => x.id === tipoEq)?.nome ?? null; const nomeCatEq = (catsEq.data ?? []).find((x: any) => x.id === catEq)?.nome ?? null;
  const equipSel: any = (cd.data?.equipamentos ?? []).find((e: any) => e.id === equip) ?? null;

  const montar = () => {
    const c: Record<string, unknown> = {};
    if (cliente && cliente.id !== os.cliente_id) c.cliente_id = cliente.id;
    if (equip !== (os.equipamento_id ?? null)) c.equipamento_id = equip;
    if (end !== (os.endereco_id ?? null)) c.endereco_id = end;
    if (tipo !== (os.tipo_id ?? null)) c.tipo_id = tipo;
    if (prio !== (os.prioridade ?? 'normal')) c.prioridade = prio;
    if (tecnico && tecnico !== os.tecnico_id) c.tecnico_id = tecnico;
    if (descricao.trim() !== String(os.descricao ?? '').trim()) c.descricao = descricao.trim();
    if ((defeito.trim() || null) !== ((os.defeito ?? '').trim() || null)) c.defeito = defeito.trim() || null;
    if (comEquipDetalhe) { if (marca !== (os.equip_marca ?? null)) c.equip_marca = marca; if (modelo !== (os.equip_modelo ?? null)) c.equip_modelo = modelo; }
    return c;
  };
  const fazerSalvar = async () => {
    setErro(null);
    if (!podeEditar) return;
    if (!cliente) { const m = 'Escolha o cliente.'; setErro(m); throw new Error(m); }
    if (!descricao.trim()) { const m = 'Descreva o que o cliente pediu.'; setErro(m); throw new Error(m); }
    const c = montar(); if (!Object.keys(c).length) return;
    await salvar(c);
  };
  useEffect(() => { registrar(fazerSalvar); return () => registrar(null); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cliente?.id, equip, end, tipo, prio, tecnico, descricao, defeito, marca, modelo, podeEditar, os.id, os.cliente_id, os.equipamento_id, os.endereco_id, os.tipo_id, os.prioridade, os.tecnico_id, os.descricao, os.defeito, os.equip_marca, os.equip_modelo]);

  return (
    <View style={{ gap: 12 }} testID="aba-cadastro">
      {!podeEditar ? <Texto muted>{editavel ? 'Você não tem permissão para editar estes dados.' : 'Esta O.S. está encerrada: os dados do cadastro ficam somente para consulta.'}</Texto> : null}
      <Secao titulo="Atendimento" />
      {bloqueiaCliente ? <Cartao testID="cadastro-cliente"><Texto muted>Cliente</Texto><Texto style={{ fontWeight: '800' }}>{cliente?.nome ?? '—'}</Texto>
        {podeEditar ? <Texto muted>O cliente não pode ser trocado depois que a O.S. tem assinatura ou orçamento vinculado.</Texto> : null}</Cartao>
        : <CampoCliente valor={cliente} onChange={(c) => { setCliente(c); if (c?.id !== os.cliente_id) { setEquip(null); setEnd(null); } }} />}
      {cd.data?.equipamentos?.length ? <Seletor rotulo="Equipamento do cliente" travado={!podeEditar} opcoes={cd.data.equipamentos.map((e: any) => ({ id: e.id, rotulo: e.nome, sub: [e.marca, e.modelo, e.serie].filter(Boolean).join(' · ') }))} valor={equip} onChange={setEquip} placeholder="Selecionar" testID="cad-equip" /> : null}
      {equipSel ? <Texto muted>{[equipSel.marca, equipSel.modelo].filter(Boolean).join(' · ')}{equipSel.serie ? ` · Série/chassi ${equipSel.serie}` : ''}{equipSel.horimetro ? ` · Horímetro ${equipSel.horimetro}` : ''}</Texto> : null}
      {cd.data?.enderecos?.length ? <Seletor rotulo="Endereço do atendimento" travado={!podeEditar} opcoes={cd.data.enderecos.map((e: any) => ({ id: e.id, rotulo: e.rotulo || e.logradouro || 'Endereço', sub: e.logradouro }))} valor={end} onChange={setEnd} placeholder="Selecionar" testID="cad-end" /> : null}
      {comEquipDetalhe ? <>
        <Secao titulo={interna ? 'Identificação do equipamento' : 'Equipamento ou instalação'} />
        <Texto muted>{[nomeCatEq, nomeTipoEq].filter(Boolean).join(' · ') || '—'}</Texto>
        {marcas.length || marca ? <Seletor rotulo="Marca" titulo="Marca" travado={!podeEditar} opcoes={marcas.map((x: any) => ({ id: x.nome, rotulo: x.nome }))} valor={marca} onChange={(v) => { setMarca(v); setModelo(null); }} placeholder="Selecionar" testID="cad-marca" /> : null}
        {marca && (modelos.length || modelo) ? <Seletor rotulo="Modelo" titulo="Modelo" travado={!podeEditar} opcoes={modelos.map((x: any) => ({ id: x.nome, rotulo: x.nome }))} valor={modelo} onChange={setModelo} placeholder="Selecionar" testID="cad-modelo" /> : null}
      </> : null}
      <Secao titulo="Classificação" />
      <Seletor rotulo="Tipo de atendimento" travado={!podeEditar} opcoes={tipos.map((x: any) => ({ id: x.id, rotulo: x.nome }))} valor={tipo} onChange={setTipo} placeholder="Selecionar" testID="cad-tipo" />
      <Secao titulo="Responsável e prazo" />
      {podeTecnico ? <Seletor rotulo="Técnico responsável" opcoes={profissionais.map((m: any) => ({ id: m.user_id, rotulo: m.eu ? `${m.nome} (você)` : m.nome }))} valor={tecnico} onChange={setTecnico} testID="cad-tecnico" /> : null}
      <Seletor rotulo="Prioridade" travado={!podeEditar} opcoes={PRIORIDADES} valor={prio} onChange={(v) => setPrio(v ?? 'normal')} testID="cad-prio" />
      {children}
      <Secao titulo="Descrição" />
      <Campo rotulo="O que o cliente pediu? *" value={descricao} onChangeText={(v) => { setDescricao(v); setErro(null); }} multiline editable={podeEditar} testID="cad-desc" />
      <Campo rotulo="Defeito informado" value={defeito} onChangeText={setDefeito} multiline editable={podeEditar} testID="cad-defeito" />
      {erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}
