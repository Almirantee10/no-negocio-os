import React from 'react';
import { Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useTheme } from '../lib/useTheme';

const MESES = 8;
/** Prazo de guarda das fotos: 8 meses depois de finalizar (ou cancelar) a O.S. Antes do prazo avisa a data; depois, informa a remoção. */
export function AvisoRetencaoFotos({ osId }: { osId: string }) {
  const t = useTheme();
  const q = useQuery({ queryKey: ['retencao-fotos', osId], staleTime: 60_000, queryFn: async () => {
    const o = await supabase.from('ordens_servico').select('status,finalizado_em,atualizado_em').eq('id', osId).maybeSingle();
    const r = await supabase.from('os_fotos_removidas').select('removido_em').eq('os_id', osId).maybeSingle(); // sem a tabela/permissão: ignora
    return { o: o.data as any, removido: r.error ? null : (r.data as any) };
  } });
  const o = q.data?.o; if (!o || !['concluida', 'cancelada'].includes(o.status)) return null;
  const base = new Date(o.finalizado_em ?? o.atualizado_em); const limite = new Date(base); limite.setMonth(limite.getMonth() + MESES);
  const fmt = (d: Date) => d.toLocaleDateString('pt-BR');
  const removidas = !!q.data?.removido || limite.getTime() <= Date.now();
  return (
    <View testID="aviso-retencao-fotos" style={{ backgroundColor: removidas ? '#D9770622' : t.card, borderWidth: 1, borderColor: removidas ? '#D97706' : t.border, borderRadius: 12, padding: 10 }}>
      <Text style={{ color: t.fg, fontSize: 13 }}>{removidas ? `Fotos removidas pelo prazo de retenção de ${MESES} meses. A O.S., os valores e as assinaturas continuam salvos.` : `As fotos desta O.S. ficam guardadas por ${MESES} meses após a finalização e serão removidas em ${fmt(limite)}. Baixe o PDF com as fotos antes dessa data, se precisar.`}</Text>
    </View>);
}
