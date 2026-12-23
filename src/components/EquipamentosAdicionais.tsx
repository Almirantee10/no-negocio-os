import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useCadastro, useTiposAtivos, useVinculos } from '../lib/queries/cadastros';
import { useModelos } from '../lib/queries/recebimento';
import { ESTADOS, itensDoModelo, type EstadoItem, type ItemChecklist } from '../lib/recebimento';
import { Seletor } from './Seletor';
import { CaixaAcessorios } from './CaixaAcessorios';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto, Titulo } from './ui';

type Row = { id: string; ordem: number; tipo_equipamento: string; marca: string | null; modelo: string | null; acessorios_itens: { id: string; nome: string; qtd: number }[]; itens: ItemChecklist[]; estado_geral: string | null };

function Card({ osId, row, ordem, editavel, onFeito, onCancelar }: { osId: string; row?: Row; ordem: number; editavel: boolean; onFeito: () => void; onCancelar?: () => void }) {
  const { empresa } = useSessao() as any; const qc = useQueryClient();
  const { tipos } = useTiposAtivos(); const tiposTodos = useCadastro('tipos_equipamento'); const catsQ = useCadastro('categorias_equipamento'); const marcasQ = useCadastro('marcas_equipamento'); const modelosQ = useCadastro('modelos_equipamento'); const acCad = useCadastro('acessorios'); const vinc = useVinculos(); const modelos = useModelos();
  const [tipo, setTipo] = useState<string | null>(row?.tipo_equipamento ?? null); const [catSel, setCatSel] = useState<string | null>(null); const [marca, setMarca] = useState<string | null>(row?.marca ?? null); const [modelo, setModelo] = useState<string | null>(row?.modelo ?? null);
  const [ac, setAc] = useState<string[]>((row?.acessorios_itens ?? []).map((x) => x.id)); const [itens, setItens] = useState<ItemChecklist[]>(row?.itens ?? []); const [geral, setGeral] = useState(row?.estado_geral ?? '');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState(false); const [conf, setConf] = useState<null | (() => void)>(null);
  const tid = (tiposTodos.data ?? []).find((x) => x.nome === tipo)?.id ?? null; const catDoTipo = (tiposTodos.data ?? []).find((x) => x.nome === tipo)?.categoria_id ?? null; const cat = catSel ?? catDoTipo;
  const catsOk = (catsQ.data ?? []).filter((c) => c.ativo && tipos.some((x) => x.categoria_id === c.id));
  const tipoIdSel = (tiposTodos.data ?? []).find((x) => x.nome === tipo)?.id ?? null;
  const marcasDaCat = (marcasQ.data ?? []).filter((x) => x.ativo && x.categoria_id === cat && (x.nome === marca || (!!tipoIdSel && ((x as any).tipos_ids ?? []).includes(tipoIdSel)))); const marcaId = marcasDaCat.find((x) => x.nome === marca)?.id ?? null;
  const modelosDaMarca = (modelosQ.data ?? []).filter((x) => x.ativo && x.marca_id === marcaId);
  const acLista = !tid ? [] : (vinc.data ?? []).filter((v) => v.tipo_id === tid).sort((a, b) => a.ordem - b.ordem).map((v) => (acCad.data ?? []).find((x) => x.id === v.acessorio_id)).filter((x): x is NonNullable<typeof x> => !!x && x.ativo);
  const preenchido = ac.length > 0 || itens.some((i) => i.estado !== 'nao_testado' || !!i.obs);
  const pedir = (fn: () => void) => { if (!row && !preenchido) fn(); else if (!preenchido) fn(); else setConf(() => fn); };
  const salvar = useMutation({ mutationFn: async () => {
    if (!tipo) throw new Error('Informe o tipo do equipamento.');
    const sem = itens.filter((i) => i.estado === 'avaria' && !(i.obs ?? '').trim()); if (sem.length) throw new Error(`Descreva a avaria em: ${sem.map((i) => i.item).join(', ')}.`);
    const acessorios_itens = acLista.filter((a) => ac.includes(a.id)).map((a) => ({ id: a.id, nome: a.nome, qtd: (row?.acessorios_itens.find((x) => x.id === a.id)?.qtd) ?? 1 }));
    const c = { tipo_equipamento: tipo!, marca, modelo, acessorios_itens, itens, estado_geral: geral.trim() || null };
    const { error } = row ? await supabase.from('os_equipamentos_extra').update(c).eq('id', row.id) : await supabase.from('os_equipamentos_extra').insert({ ...c, os_id: osId, empresa_id: empresa.id, ordem });
    if (error) throw new Error(error.message.includes('encerrada') ? 'A O.S. está encerrada; os equipamentos não podem mais mudar.' : 'Não foi possível salvar o equipamento.'); },
    onSuccess: () => { setOk(true); setErro(null); void qc.invalidateQueries({ queryKey: ['eq-extra', osId] }); onFeito(); }, onError: (e: any) => { setOk(false); setErro(e.message); } });
  const remover = useMutation({ mutationFn: async () => { const { error } = await supabase.from('os_equipamentos_extra').delete().eq('id', row!.id); if (error) throw new Error('Não foi possível remover o equipamento.'); }, onSuccess: () => { void qc.invalidateQueries({ queryKey: ['eq-extra', osId] }); onFeito(); }, onError: (e: any) => setErro(e.message) });
  const trocarTipo = (v: string | null) => { if (!v || v === tipo) return; pedir(() => { setTipo(v); setAc([]); setMarca(null); setModelo(null); setItens(itensDoModelo(modelos.data?.mapa[v] ?? [])); }); };
  const trocarCat = (v: string | null) => { if (v === cat) return; pedir(() => { setCatSel(v); setTipo(null); setAc([]); setItens([]); setMarca(null); setModelo(null); }); };
  const mudaItem = (i: number, p: Partial<ItemChecklist>) => setItens((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (
    <Cartao testID={`eq-extra-${ordem}`}>
      <Texto style={{ fontWeight: '800' }}>Equipamento {ordem + 1}{tipo ? ` · ${tipo}` : ''}</Texto>
      {conf ? <Cartao><Texto>Trocar a seleção vai substituir acessórios e checklist já preenchidos. Continuar?</Texto><View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setConf(null)} style={{ flex: 1 }} /><Botao titulo="Trocar" onPress={() => { conf(); setConf(null); }} style={{ flex: 1 }} /></View></Cartao> : null}
      {catsOk.length ? <Seletor rotulo="Categoria" titulo="Categoria" opcoes={catsOk.map((c) => ({ id: c.id, rotulo: c.nome }))} valor={cat} onChange={trocarCat} placeholder="Selecionar categoria" testID={`eq-extra-cat-${ordem}`} /> : null}
      <Seletor rotulo="Tipo de equipamento *" titulo="Tipo de equipamento" opcoes={tipos.filter((x) => !catsOk.length || x.categoria_id === cat).map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={tipo} onChange={trocarTipo} placeholder={catsOk.length && !cat ? 'Escolha a categoria primeiro' : 'Selecionar equipamento'} testID={`eq-extra-tipo-${ordem}`} />
      {tipo && marcasDaCat.length ? <Seletor rotulo="Marca (opcional)" titulo="Marca" opcoes={marcasDaCat.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={marca} onChange={(v) => { setMarca(v); setModelo(null); }} placeholder="Não informar" /> : null}
      {tipo && marca && modelosDaMarca.length ? <Seletor rotulo="Modelo (opcional)" titulo="Modelo" opcoes={modelosDaMarca.map((x) => ({ id: x.nome, rotulo: x.nome }))} valor={modelo} onChange={setModelo} placeholder="Não informar" /> : null}
      {tipo && acLista.length ? <CaixaAcessorios lista={acLista} sel={ac} onChange={setAc} testID={`eq-extra-ac-${ordem}`} /> : null}
      {tipo && itens.length ? <>
        <Texto style={{ fontWeight: '800' }}>Checklist de recebimento</Texto>
        {itens.map((it, i) => (
          <Cartao key={it.item}><Texto style={{ fontWeight: '700' }}>{it.item}</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ESTADOS.map((s) => <Chip key={s.id} rotulo={s.rotulo} ativo={it.estado === s.id} onPress={() => mudaItem(i, { estado: s.id as EstadoItem })} />)}</View>
            {it.estado === 'avaria' ? <Campo rotulo="Descreva a avaria *" value={it.obs ?? ''} onChangeText={(v) => mudaItem(i, { obs: v })} multiline /> : null}</Cartao>))}
        <Campo rotulo="Estado geral / observações" value={geral} onChangeText={setGeral} multiline />
      </> : null}
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem="Equipamento salvo." /> : null}
      {editavel ? <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo={row ? 'Atualizar equipamento' : 'Salvar equipamento'} onPress={() => { setErro(null); setOk(false); salvar.mutate(); }} carregando={salvar.isPending} testID={`eq-extra-salvar-${ordem}`} style={{ flex: 1 }} />
        {row ? <Botao titulo="Remover" variante="secundario" onPress={() => remover.mutate()} carregando={remover.isPending} testID={`eq-extra-remover-${ordem}`} style={{ flex: 1 }} /> : onCancelar ? <Botao titulo="Cancelar" variante="secundario" onPress={onCancelar} style={{ flex: 1 }} /> : null}
      </View> : null}
    </Cartao>
  );
}

// Outros equipamentos da mesma O.S. (cada um com seus próprios acessórios e checklist). O primeiro é o recebimento principal.
export function EquipamentosAdicionais({ osId, editavel }: { osId: string; editavel: boolean }) {
  const q = useQuery({ queryKey: ['eq-extra', osId], queryFn: async () => {
    const { data, error } = await supabase.from('os_equipamentos_extra').select('id,ordem,tipo_equipamento,marca,modelo,acessorios_itens,itens,estado_geral').eq('os_id', osId).order('ordem'); if (error) throw error; return (data ?? []) as Row[]; } });
  const [novo, setNovo] = useState(false);
  const lista = q.data ?? []; const prox = lista.length + 1;
  return (
    <View style={{ gap: 10 }} testID="equipamentos-adicionais">
      {lista.length ? <Titulo>Outros equipamentos desta O.S.</Titulo> : null}
      {lista.map((r, i) => <Card key={r.id + r.ordem} osId={osId} row={r} ordem={i + 1} editavel={editavel} onFeito={() => undefined} />)}
      {novo ? <Card key={`novo-${prox}`} osId={osId} ordem={prox} editavel onFeito={() => setNovo(false)} onCancelar={() => setNovo(false)} /> : null}
      {editavel && !novo ? <Botao titulo="+ Adicionar outro equipamento" variante="secundario" onPress={() => setNovo(true)} testID="eq-extra-adicionar" /> : null}
    </View>
  );
}
