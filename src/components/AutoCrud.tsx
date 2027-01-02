import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { mensagemErroAuto, montarPayload, validarCampos, type CampoAuto } from '../lib/auto';
import { Botao, Campo, Carregando, Cartao, Chip, Erro, Sucesso, Texto } from './ui';
import { Seletor } from './Seletor';

type Reg = Record<string, any>;
type Extra = { tabela: string; fk: string; campo: string; permissao: string };
// Cadastro padrão do Automotivo: lista com busca e filtro, formulário de criação/edição, ativar/desativar. Tudo gravado no banco (RLS por empresa e produto).
export function AutoCrud({ tabela, singular, campos, titulo, subtitulo, select = '*', extra, vazio }: {
  tabela: string; singular: string; campos: CampoAuto[]; titulo: (r: Reg) => string; subtitulo: (r: Reg, extras: Record<string, any>) => string; select?: string; extra?: Extra; vazio: string;
}) {
  const t = useTheme(); const { empresa, pode } = useSessao(); const qc = useQueryClient(); const eid = empresa?.id;
  const podeGerenciar = pode(tabela === 'auto_veiculos' || tabela === 'auto_clientes' ? 'cliente.gerenciar' : 'catalogo.gerenciar');
  const verExtra = !!extra && pode(extra.permissao);
  const [busca, setBusca] = useState(''); const [estado, setEstado] = useState<'ativos' | 'inativos' | 'todos'>('ativos');
  const [edit, setEdit] = useState<string | 'novo' | null>(null); const [v, setV] = useState<Record<string, string>>({}); const [erros, setErros] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null); const [falha, setFalha] = useState<string | null>(null); const trava = useRef(false);
  const temCliente = campos.some((c) => c.tipo === 'cliente');
  const q = useQuery({ queryKey: ['auto', tabela, eid], enabled: !!eid, queryFn: async () => { const { data, error } = await supabase.from(tabela).select(select).order('criado_em', { ascending: false }).limit(1000); if (error) throw error; return (data ?? []) as unknown as Reg[]; } });
  const clientes = useQuery({ queryKey: ['auto', 'auto_clientes', eid, 'opcoes'], enabled: !!eid && temCliente, queryFn: async () => { const { data, error } = await supabase.from('auto_clientes').select('id, nome').eq('ativo', true).order('nome').limit(1000); if (error) throw error; return data ?? []; } });
  const extras = useQuery({ queryKey: ['auto', extra?.tabela, eid], enabled: !!eid && verExtra, queryFn: async () => { const { data, error } = await supabase.from(extra!.tabela).select('*'); if (error) throw error; return Object.fromEntries((data ?? []).map((x: any) => [x[extra!.fk], x])); } });
  const lista = useMemo(() => {
    const b = busca.trim().toLowerCase();
    return (q.data ?? []).filter((r) => (estado === 'todos' || (estado === 'ativos' ? r.ativo : !r.ativo)) && (!b || JSON.stringify(Object.values(r)).toLowerCase().includes(b)));
  }, [q.data, busca, estado]);
  const abrir = (r?: Reg) => {
    setErros({}); setMsg(null); setFalha(null);
    const base: Record<string, string> = {}; for (const c of campos) base[c.id] = c.extra ? String(extras.data?.[r?.id]?.[extra!.campo] ?? '') : r?.[c.id] == null ? '' : String(r[c.id]).replace('.', c.tipo === 'numero' ? ',' : '.');
    setV(base); setEdit(r ? r.id : 'novo');
  };
  const salvar = useMutation({ mutationFn: async () => {
    const e = validarCampos(campos, v); setErros(e); if (Object.keys(e).length) throw new Error('validacao');
    const payload = montarPayload(campos, v); let id = edit !== 'novo' ? edit : null;
    if (id) { const { error } = await supabase.from(tabela).update(payload).eq('id', id); if (error) throw error; }
    else { const { data, error } = await supabase.from(tabela).insert({ ...payload, empresa_id: eid }).select('id').single(); if (error) throw error; id = data.id; }
    const ex = campos.find((c) => c.extra);
    if (extra && ex && verExtra && (v[ex.id] ?? '').trim()) { const { error } = await supabase.from(extra.tabela).upsert({ [extra.fk]: id, empresa_id: eid, [extra.campo]: Number((v[ex.id]).replace(/\./g, '').replace(',', '.')), atualizado_em: new Date().toISOString() }, { onConflict: extra.fk }); if (error) throw error; }
  }, onSuccess: () => { qc.invalidateQueries({ queryKey: ['auto'] }); setEdit(null); setMsg(`${singular[0].toUpperCase()}${singular.slice(1)} salvo com sucesso.`); }, onError: (e: any) => { if (e?.message !== 'validacao') setFalha(mensagemErroAuto(e)); } });
  const alternar = useMutation({ mutationFn: async (r: Reg) => { const { error } = await supabase.from(tabela).update({ ativo: !r.ativo }).eq('id', r.id); if (error) throw error; }, onSuccess: () => qc.invalidateQueries({ queryKey: ['auto'] }), onError: (e: any) => setFalha(mensagemErroAuto(e)) });
  const enviar = () => { if (trava.current) return; trava.current = true; setFalha(null); salvar.mutate(undefined, { onSettled: () => { trava.current = false; } }); };
  const set = (id: string, val: string) => setV((s) => ({ ...s, [id]: val }));
  const mascara = (tp: string) => (tp === 'cpfcnpj' ? 'cpfcnpj' : tp === 'telefone' ? 'telefone' : undefined) as any;

  return (
    <View style={{ gap: 12 }} testID={`crud-${tabela}`}>
      {msg ? <Sucesso mensagem={msg} /> : null}{falha ? <Erro mensagem={falha} /> : null}
      {edit ? (
        <Cartao testID={`form-${tabela}`}>
          <View style={{ gap: 10 }}>
            <Texto style={{ fontWeight: '800', fontSize: 17 }}>{edit === 'novo' ? `Novo ${singular}` : `Editar ${singular}`}</Texto>
            {campos.filter((c) => !c.extra || verExtra).map((c) => c.tipo === 'opcoes' ? (
              <Seletor key={c.id} rotulo={c.rotulo} opcoes={c.opcoes ?? []} valor={v[c.id] || null} onChange={(x) => set(c.id, x ?? '')} obrigatorio={c.obrigatorio} erro={erros[c.id]} testID={`f-${c.id}`} />
            ) : c.tipo === 'cliente' ? (
              <Seletor key={c.id} rotulo={c.rotulo} opcoes={(clientes.data ?? []).map((x: any) => ({ id: x.id, rotulo: x.nome }))} valor={v[c.id] || null} onChange={(x) => set(c.id, x ?? '')} obrigatorio={c.obrigatorio} erro={erros[c.id]} carregando={clientes.isLoading} testID={`f-${c.id}`} placeholder="Selecione o cliente" />
            ) : (
              <Campo key={c.id} rotulo={c.rotulo + (c.obrigatorio ? ' *' : '')} value={v[c.id] ?? ''} onChangeText={(x) => set(c.id, c.tipo === 'placa' ? x.toUpperCase() : x)} erro={erros[c.id]} mascara={mascara(c.tipo)} multiline={c.tipo === 'multilinha'} autoCapitalize={c.tipo === 'email' ? 'none' : undefined}
                keyboardType={c.tipo === 'numero' || c.tipo === 'inteiro' ? 'decimal-pad' : c.tipo === 'email' ? 'email-address' : c.tipo === 'telefone' ? 'phone-pad' : undefined} testID={`f-${c.id}`} />
            ))}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setEdit(null)} testID="auto-cancelar" /></View>
              <View style={{ flex: 1 }}><Botao titulo="Salvar" onPress={enviar} carregando={salvar.isPending} testID="auto-salvar" /></View>
            </View>
          </View>
        </Cartao>
      ) : podeGerenciar ? <Botao titulo={`+ Novo ${singular}`} onPress={() => abrir()} testID="auto-novo" /> : <Texto muted>Você pode consultar este cadastro, mas não alterá-lo.</Texto>}
      <Campo rotulo="Pesquisar" value={busca} onChangeText={setBusca} testID="auto-busca" />
      <View style={{ flexDirection: 'row', gap: 6 }}>{(['ativos', 'inativos', 'todos'] as const).map((e) => <Chip key={e} rotulo={e[0].toUpperCase() + e.slice(1)} ativo={estado === e} onPress={() => setEstado(e)} />)}</View>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar. Puxe para atualizar ou tente novamente." onTentar={() => q.refetch()} /> : !lista.length ? <Texto muted testID="auto-vazio">{(q.data ?? []).length ? 'Nada encontrado com estes filtros.' : vazio}</Texto> : lista.map((r) => (
        <Cartao key={r.id} testID={`auto-item-${r.id}`}>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><Texto style={{ fontWeight: '800', flex: 1, opacity: r.ativo ? 1 : 0.55 }}>{titulo(r)}</Texto>{!r.ativo ? <Texto muted>Inativo</Texto> : null}</View>
            <Texto muted>{subtitulo(r, extras.data ?? {})}</Texto>
            {podeGerenciar ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <View style={{ flex: 1 }}><Botao titulo="Editar" variante="secundario" onPress={() => abrir(r)} testID={`auto-editar-${r.id}`} /></View>
              <View style={{ flex: 1 }}><Botao titulo={r.ativo ? 'Desativar' : 'Ativar'} variante="secundario" onPress={() => alternar.mutate(r)} testID={`auto-alternar-${r.id}`} /></View>
            </View> : null}
          </View>
        </Cartao>
      ))}
    </View>
  );
}
