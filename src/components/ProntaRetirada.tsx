import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useRetiradaOs } from '../lib/queries/retiradaOs';
import { Botao, Cartao, Erro, Sucesso, Texto } from './ui';

const fmt = (v: string) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

// Etapa "Pronta para retirada" (assistência interna): um único botão. Não pede assinatura nem identificação de quem vai retirar.
// Grava data, horário e usuário; a O.S. passa a aparecer no Kanban e no filtro "Prontas para retirada" até a retirada ser confirmada.
export function ProntaRetirada({ osId, nomeUsuario }: { osId: string; nomeUsuario: (id: string) => string | undefined }) {
  const { empresa, pode, session } = useSessao() as any; const qc = useQueryClient(); const editar = pode('os.editar');
  const q = useRetiradaOs(osId); const [erro, setErro] = useState<string | null>(null);
  const ql = useQuery({ queryKey: ['qualidade-ok', osId], queryFn: async () => { const { data, error } = await supabase.from('os_qualidade').select('aprovado_em').eq('os_id', osId).maybeSingle(); if (error) throw error; return data as any; } });
  const dg = useQuery({ queryKey: ['diagnostico-res', osId], queryFn: async () => { const { data } = await supabase.from('os_diagnostico').select('resultado').eq('os_id', osId).maybeSingle(); return data as any; } });
  const marcar = useMutation({ mutationFn: async () => {
    const { error } = await supabase.from('os_retirada').upsert({ os_id: osId, empresa_id: empresa.id, pronto_em: new Date().toISOString() }, { onConflict: 'os_id', ignoreDuplicates: false });
    if (error) throw new Error(/qualidade/i.test(error.message) ? 'Aprove o checklist de qualidade (etapa Testes) antes de liberar o aparelho.' : 'Não foi possível atualizar o status. Tente novamente.'); },
    onSuccess: () => { setErro(null); for (const k of ['retirada', 'retirada-pronto', 'os', 'dashboard']) void qc.invalidateQueries({ queryKey: [k] }); void qc.invalidateQueries({ queryKey: ['retirada', osId] }); }, onError: (e: any) => setErro(e.message) });
  if (q.isLoading || ql.isLoading || dg.isLoading) return null;
  const r = q.data; const liberado = !!ql.data?.aprovado_em || dg.data?.resultado === 'sem_reparo';
  const quem = r?.pronto_por ? (r.pronto_por === session?.user?.id ? 'Você' : (nomeUsuario(r.pronto_por) ?? 'Usuário')) : null;
  return (
    <Cartao testID="pronta-retirada">
      <Texto style={{ fontWeight: '800', fontSize: 16 }}>Pronta para retirada</Texto>
      {r?.pronto_em ? <>
        <Sucesso mensagem={`Status atualizado: pronta para retirada em ${fmt(r.pronto_em)}${quem ? ` · por ${quem}` : ''}.`} />
        <Texto muted>O equipamento fica aguardando retirada pelo tempo necessário. Você pode sair da O.S. e voltar depois para coletar as assinaturas.</Texto>
      </> : <>
        <Texto muted>Marque quando o equipamento estiver pronto. Não é preciso assinar agora: as assinaturas são coletadas na próxima etapa, quando o cliente comparecer.</Texto>
        {!liberado ? <Texto testID="pronta-bloqueada" muted>Aprove o checklist de qualidade (etapa Testes) para liberar o aparelho.</Texto> : null}
        {editar && liberado ? <Botao titulo="Marcar como pronta para retirada" onPress={() => { setErro(null); marcar.mutate(); }} carregando={marcar.isPending} testID="marcar-pronta" /> : null}
      </>}
      {erro ? <Erro mensagem={erro} /> : null}
    </Cartao>
  );
}
