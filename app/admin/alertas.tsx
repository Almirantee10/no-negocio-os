import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { alertasDe } from '../../src/lib/admin';
import { useAdminLinhas, useAdminRpc } from '../../src/lib/queries/admin';
import { Estado, GradeAuto, Kpi, Pagina, Painel, fDataHora } from '../../src/components/admin/ui';

export default function Alertas() {
  const t = useTheme(); const q = useAdminLinhas(); const f = useAdminRpc<any[]>('falhas', 'admin_falhas_integracao'); const a = alertasDe(q.data ?? []);
  return (
    <Pagina titulo="Alertas" sub="O que precisa de atenção hoje. Toque em um alerta para ver os clientes.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={230}>{a.map((x) => <Kpi key={x.id} testID={`alerta-${x.id}`} rotulo={x.rotulo} valor={String(x.n)} tom={x.n ? (['vencidas', 'teste_hoje'].includes(x.id) ? 'erro' : 'aviso') : 'neutro'} onPress={() => router.push(`/admin/empresas?preset=${x.id}` as any)} />)}</GradeAuto>
        <Painel titulo="Falhas de integração de pagamento (últimos 7 dias)">
          {(f.data ?? []).length === 0 ? <Text style={{ color: t.muted }}>Nenhuma falha registrada.</Text> : (f.data ?? []).map((x) => <View key={x.id} style={{ borderTopWidth: 1, borderTopColor: t.border, paddingVertical: 6 }}><Text style={{ color: t.fg }}>{x.origem}: {x.mensagem}</Text><Text style={{ color: t.muted, fontSize: 12 }}>{fDataHora(x.criado_em)}</Text></View>)}</Painel>
      </Estado>
    </Pagina>
  );
}
