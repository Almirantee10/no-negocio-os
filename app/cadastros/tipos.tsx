import React, { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

type Item = { id: string; nome: string; ativo: boolean };
const TABELAS = { tipos: { t: 'tipos_atendimento', titulo: 'Tipos de atendimento', novo: 'Novo tipo de atendimento' }, categorias: { t: 'categorias_servico', titulo: 'Categorias de serviço', novo: 'Nova categoria' } } as const;

export default function Cadastros() {
  const { aba: abaParam } = useLocalSearchParams<{ aba?: string }>();
  const { empresa, pode } = useSessao(); const qc = useQueryClient();
  const [aba, setAba] = useState<'tipos' | 'categorias'>(abaParam === 'categorias' ? 'categorias' : 'tipos');
  const [nome, setNome] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  const cfg = TABELAS[aba]; const podeEditar = pode('config.editar');
  const { data, isLoading } = useQuery({ queryKey: ['cad', aba, empresa?.id], enabled: !!empresa, queryFn: async () => { const { data, error } = await supabase.from(cfg.t).select('id,nome,ativo').order('nome'); if (error) throw error; return data as Item[]; } });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['cad'] }); qc.invalidateQueries({ queryKey: ['tipos-cat'] }); };
  async function salvar() {
    setErro(null); setOk(null); const n = nome.trim();
    if (n.length < 2) return setErro('Informe o nome (mínimo 2 caracteres).');
    if ((data ?? []).some((i) => i.nome.toLowerCase() === n.toLowerCase())) return setErro('Já existe um cadastro com esse nome.');
    setSalvando(true);
    const { error } = await supabase.from(cfg.t).insert({ empresa_id: empresa!.id, nome: n });
    setSalvando(false);
    if (error) return setErro(error.code === '23505' ? 'Já existe um cadastro com esse nome.' : 'Não foi possível salvar. Verifique sua permissão e tente de novo.');
    setNome(''); setOk('Cadastro salvo.'); refresh();
  }
  async function alternar(i: Item) {
    setErro(null); const { error } = await supabase.from(cfg.t).update({ ativo: !i.ativo }).eq('id', i.id);
    if (error) setErro('Não foi possível alterar.'); else refresh();
  }
  return (
    <Tela>
      <Cabecalho titulo="Cadastros" />
      <View style={{ flexDirection: 'row', gap: 8 }}>{(Object.keys(TABELAS) as (keyof typeof TABELAS)[]).map((k) => <Chip key={k} rotulo={TABELAS[k].titulo} ativo={aba === k} onPress={() => { setAba(k); setErro(null); setOk(null); }} />)}</View>
      {podeEditar ? <Cartao><Campo rotulo={cfg.novo} value={nome} onChangeText={setNome} testID="cad-nome" placeholder="Nome" />
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        <Botao titulo="Salvar" onPress={salvar} carregando={salvando} testID="cad-salvar" /></Cartao> : <Texto muted>Somente quem gerencia o negócio pode cadastrar.</Texto>}
      {isLoading ? <Carregando /> : (data ?? []).map((i) => (
        <Cartao key={i.id}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Texto style={{ flex: 1, fontWeight: '700', opacity: i.ativo ? 1 : 0.5 }}>{i.nome}{i.ativo ? '' : ' (inativo)'}</Texto>
          {podeEditar ? <Botao titulo={i.ativo ? 'Desativar' : 'Ativar'} variante="secundario" onPress={() => alternar(i)} style={{ minHeight: 40 }} /> : null}</View></Cartao>))}
    </Tela>
  );
}
