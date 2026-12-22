import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useRecebimento } from '../lib/queries/recebimento';
import { useModelos } from '../lib/queries/recebimento';
import { ESTADOS_Q, itensIniciais, podeAprovar, resumoQ, type EstadoQ, type ItemQ } from '../lib/qualidade';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto, Titulo } from './ui';

const fmt = (v: string) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

// Checklist de qualidade (assistência interna): testes finais antes de liberar o aparelho. A aprovação libera "pronto para retirada".
export function Qualidade({ osId, cancelada }: { osId: string; cancelada?: boolean }) {
  const { empresa, pode } = useSessao() as any; const qc = useQueryClient(); const editar = pode('os.editar') && !cancelada;
  const rec = useRecebimento(osId); const modelos = useModelos('qualidade');
  const q = useQuery({ queryKey: ['qualidade', osId], queryFn: async () => { const { data, error } = await supabase.from('os_qualidade').select('tipo_equipamento,itens,obs,aprovado_em').eq('os_id', osId).maybeSingle(); if (error) throw error; return data as any; } });
  const pr = useQuery({ queryKey: ['retirada-pronto', osId], queryFn: async () => { const { data, error } = await supabase.from('os_retirada').select('pronto_em').eq('os_id', osId).maybeSingle(); if (error) throw error; return data as any; } });
  const [itens, setItens] = useState<ItemQ[]>([]); const [obs, setObs] = useState(''); const [carregado, setCarregado] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const tipo = q.data?.tipo_equipamento ?? rec.data?.tipo_equipamento ?? 'Outro';
  useEffect(() => { if (q.isLoading || rec.isLoading || modelos.isLoading || carregado) return; setItens(q.data?.itens?.length ? q.data.itens : itensIniciais(tipo, modelos.data?.mapa[tipo])); setObs(q.data?.obs ?? ''); setCarregado(true); }, [q.isLoading, rec.isLoading, modelos.isLoading, modelos.data, q.data, tipo, carregado]);
  const inval = () => { void qc.invalidateQueries({ queryKey: ['qualidade', osId] }); void qc.invalidateQueries({ queryKey: ['qualidade-ok', osId] }); };
  const gravar = useMutation({ mutationFn: async (aprovar: boolean) => {
    if (aprovar) { const m = podeAprovar(itens); if (m) throw new Error(m); }
    const { error } = await supabase.from('os_qualidade').upsert({ os_id: osId, empresa_id: empresa.id, tipo_equipamento: tipo, itens, obs: obs.trim() || null, aprovado_em: aprovar ? new Date().toISOString() : null }, { onConflict: 'os_id' });
    if (error) throw new Error(error.message.includes('pronto') ? 'O aparelho já foi marcado como pronto; o checklist não pode mais mudar.' : 'Não foi possível salvar o checklist. Tente novamente.');
    return aprovar; }, onSuccess: (aprovou) => { setOk(aprovou ? 'Checklist aprovado. O aparelho pode ser liberado.' : 'Checklist salvo.'); setErro(null); inval(); }, onError: (e: any) => { setOk(null); setErro(e.message); } });
  if (!carregado) return null;
  const aprovado = !!q.data?.aprovado_em; const travado = !!pr.data?.pronto_em; const livre = editar && !travado; const r = resumoQ(itens);
  const muda = (i: number, p: Partial<ItemQ>) => { setItens((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x))); setOk(null); setErro(null); };
  return (
    <Cartao testID="qualidade">
      <Titulo>Checklist de qualidade</Titulo>
      {aprovado ? <Texto testID="qualidade-aprovado" style={{ fontWeight: '700' }}>✔ Aprovado em {fmt(q.data.aprovado_em)}</Texto> : <Texto muted>Teste o aparelho antes de liberar: {r.ok + r.nao_se_aplica} de {itens.length} conferidos{r.falha ? ` · ${r.falha} com falha` : ''}.</Texto>}
      {itens.map((it, i) => (
        <View key={it.item} style={{ gap: 6, paddingVertical: 4 }} testID={`q-item-${i}`}>
          <Texto style={{ fontWeight: '600' }}>{it.item}</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {ESTADOS_Q.filter((e) => e.id !== 'pendente').map((e) => <Chip key={e.id} rotulo={e.rotulo} ativo={it.estado === e.id} testID={`q-${i}-${e.id}`} onPress={() => (livre && !aprovado ? muda(i, { estado: it.estado === e.id ? ('pendente' as EstadoQ) : e.id }) : undefined)} />)}
          </View>
          {it.estado === 'falha' && livre && !aprovado ? <Campo rotulo="O que falhou?" value={it.obs ?? ''} onChangeText={(v) => muda(i, { obs: v })} /> : it.obs ? <Texto muted>{it.obs}</Texto> : null}
        </View>))}
      {livre && !aprovado ? <Campo rotulo="Observações do teste (opcional)" value={obs} onChangeText={setObs} multiline /> : obs ? <Texto muted>{obs}</Texto> : null}
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      {livre && !aprovado ? <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="Salvar" variante="secundario" onPress={() => { setErro(null); gravar.mutate(false); }} carregando={gravar.isPending} testID="q-salvar" style={{ flex: 1 }} />
        <Botao titulo="Aprovar e liberar" onPress={() => { setErro(null); gravar.mutate(true); }} carregando={gravar.isPending} testID="q-aprovar" style={{ flex: 1 }} />
      </View> : null}
      {livre && aprovado ? <Botao titulo="Reabrir checklist" variante="secundario" onPress={() => { setItens(q.data.itens); gravar.mutate(false); }} testID="q-reabrir" /> : null}
      {travado ? <Texto muted>O aparelho já foi liberado para retirada.</Texto> : null}
    </Cartao>
  );
}
