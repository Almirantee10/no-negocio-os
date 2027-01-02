import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { ESPECIALIDADES, mensagemErroAuto } from '../../src/lib/auto';
import { Botao, Carregando, Cartao, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

export default function AutoConfiguracoes() {
  const { empresa, pode, sair } = useSessao(); const qc = useQueryClient(); const eid = empresa?.id; const pd = pode('config.editar');
  const q = useQuery({ queryKey: ['auto', 'config', eid], enabled: !!eid, queryFn: async () => { const { data, error } = await supabase.from('auto_empresa_config').select('*').maybeSingle(); if (error) throw error; return data; } });
  const [sel, setSel] = useState<string[]>([]); const [ok, setOk] = useState(false); const [falha, setFalha] = useState<string | null>(null);
  useEffect(() => { if (q.data) setSel(q.data.especialidades ?? []); }, [q.data]);
  const salvar = useMutation({ mutationFn: async () => {
    if (!sel.length) throw Object.assign(new Error('v'), { code: 'vazio' });
    const { error } = await supabase.from('auto_empresa_config').upsert({ empresa_id: eid, especialidades: sel, configurada_em: q.data?.configurada_em ?? new Date().toISOString(), atualizado_em: new Date().toISOString() }, { onConflict: 'empresa_id' }); if (error) throw error;
  }, onSuccess: () => { setOk(true); setFalha(null); qc.invalidateQueries({ queryKey: ['auto'] }); }, onError: (e: any) => { setOk(false); setFalha(e?.code === 'vazio' ? 'Escolha pelo menos uma especialidade.' : mensagemErroAuto(e)); } });
  return (
    <Tela>
      <Texto style={{ fontSize: 20, fontWeight: '800' }}>Configurações da oficina</Texto>
      <Cartao><View style={{ gap: 10 }}>
        <Texto style={{ fontWeight: '800' }}>Especialidades</Texto>
        <Texto muted>Marque o que a sua empresa faz. Os cadastros, checklists e indicadores se adaptam a essas atividades.</Texto>
        {q.isLoading ? <Carregando /> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ESPECIALIDADES.map((e) => <Chip key={e.id} rotulo={e.rotulo} ativo={sel.includes(e.id)} onPress={() => pd && setSel((s) => (s.includes(e.id) ? s.filter((x) => x !== e.id) : [...s, e.id]))} testID={`esp-${e.id}`} />)}</View>}
        {ok ? <Sucesso mensagem="Especialidades salvas." /> : null}{falha ? <Erro mensagem={falha} /> : null}
        {pd ? <Botao titulo="Salvar especialidades" onPress={() => salvar.mutate()} carregando={salvar.isPending} testID="esp-salvar" /> : <Texto muted>Somente o administrador pode alterar.</Texto>}
      </View></Cartao>
      <Cartao><View style={{ gap: 8 }}>
        <Texto style={{ fontWeight: '800' }}>Conta</Texto>
        <Texto muted>Dados da empresa, usuários e permissões do Automotivo serão liberados na sequência desta fase.</Texto>
        <Botao titulo="Sair" variante="secundario" onPress={() => { void sair(); }} testID="auto-sair" />
      </View></Cartao>
    </Tela>
  );
}
