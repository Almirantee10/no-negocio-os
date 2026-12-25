import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { alertasDe } from '../../src/lib/admin';
import { useAdminLinhas, useAdminRpc } from '../../src/lib/queries/admin';
import { BotaoMini, Estado, GradeAuto, Kpi, Pagina, Painel, fDataHora } from '../../src/components/admin/ui';

export default function Alertas() {
  const t = useTheme(); const q = useAdminLinhas(); const f = useAdminRpc<any[]>('falhas', 'admin_falhas_integracao'); const [off, setOff] = React.useState<string[]>(() => { try { return JSON.parse((globalThis as any).localStorage?.getItem('admin_alertas_off') ?? '[]'); } catch { return []; } }); const [conf, setConf] = React.useState(false);
  const alterna = (id: string) => { const n = off.includes(id) ? off.filter((x) => x !== id) : [...off, id]; setOff(n); try { (globalThis as any).localStorage?.setItem('admin_alertas_off', JSON.stringify(n)); } catch { /* sem armazenamento */ } };
  const todos = alertasDe(q.data ?? []); const a = todos.filter((x) => !off.includes(x.id));
  return (
    <Pagina titulo="Alertas" sub="O que precisa de atenção hoje. Toque em um alerta para ver os clientes." acoes={<BotaoMini titulo="Escolher alertas" icone="options-outline" ativo={conf} onPress={() => setConf(!conf)} />}>
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        {conf ? <Painel titulo="Quais alertas você quer receber (salvo neste navegador)"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{todos.map((x) => <BotaoMini key={x.id} titulo={x.rotulo} ativo={!off.includes(x.id)} onPress={() => alterna(x.id)} />)}</View><Text style={{ color: t.muted, fontSize: 12 }}>Cada alerta aparece uma única vez, com a contagem atual; não há envios repetidos.</Text></Painel> : null}
        <GradeAuto min={230}>{a.map((x) => <Kpi key={x.id} testID={`alerta-${x.id}`} rotulo={x.rotulo} valor={String(x.n)} tom={x.n ? (['vencidas', 'teste_hoje'].includes(x.id) ? 'erro' : 'aviso') : 'neutro'} onPress={() => router.push(`/admin/empresas?preset=${x.id}` as any)} />)}</GradeAuto>
        <Painel titulo="Falhas de integração de pagamento (últimos 7 dias)">
          {(f.data ?? []).length === 0 ? <Text style={{ color: t.muted }}>Nenhuma falha registrada.</Text> : (f.data ?? []).map((x) => <View key={x.id} style={{ borderTopWidth: 1, borderTopColor: t.border, paddingVertical: 6 }}><Text style={{ color: t.fg }}>{x.origem}: {x.mensagem}</Text><Text style={{ color: t.muted, fontSize: 12 }}>{fDataHora(x.criado_em)}</Text></View>)}</Painel>
      </Estado>
    </Pagina>
  );
}
