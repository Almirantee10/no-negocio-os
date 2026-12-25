import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminLinhas, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { ETAPAS, etapaAtual, pctImplantacao } from '../../src/lib/adminCentral';
import { BarrasContagem, BotaoMini, Estado, GradeAuto, Kpi, Pagina, Painel, Selo, TabelaAdmin, fData } from '../../src/components/admin/ui';

export default function Implantacao() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<{ id: string; etapas: boolean[] }[]>('implantacao', 'admin_implantacao', {}, pode(perm.data, 'empresas.ver')); const linhas = useAdminLinhas();
  const [f, setF] = useState<'todas' | 'andamento' | 'parada' | 'concluida'>('todas');
  const mapa = useMemo(() => new Map((linhas.data ?? []).map((l) => [l.id, l])), [linhas.data]);
  const rows = useMemo(() => (q.data ?? []).filter((x) => mapa.has(x.id)).map((x) => { const l = mapa.get(x.id)!; return { id: x.id, etapas: x.etapas, pct: pctImplantacao(x.etapas), nome: l.nome_fantasia || l.nome, criado: l.criado_em, proxima: etapaAtual(x.etapas), parada: x.etapas[0] === true && !x.etapas[4] }; }), [q.data, mapa]);
  const vis = rows.filter((r) => f === 'todas' || (f === 'concluida' ? r.pct === 100 : f === 'parada' ? r.parada : r.pct < 100));
  const media = rows.length ? Math.round(rows.reduce((s, r) => s + r.pct, 0) / rows.length) : 0;
  return (
    <Pagina titulo="Acompanhamento da implantação" sub="Jornada de cada novo cliente, do pagamento à primeira O.S. finalizada">
      <Estado carregando={q.isLoading || linhas.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={170}>
          <Kpi rotulo="Empresas" valor={String(rows.length)} /><Kpi rotulo="Implantação média" valor={`${media}%`} />
          <Kpi rotulo="Implantação concluída" valor={String(rows.filter((r) => r.pct === 100).length)} tom="ok" />
          <Kpi rotulo="Contrataram e não começaram" valor={String(rows.filter((r) => r.parada).length)} tom={rows.some((r) => r.parada) ? 'aviso' : 'neutro'} />
        </GradeAuto>
        <Painel titulo="Empresas que concluíram cada etapa"><BarrasContagem itens={ETAPAS.map((e, i) => [e, rows.filter((r) => r.etapas[i]).length] as [string, number])} /></Painel>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{([['todas', 'Todas'], ['andamento', 'Em andamento'], ['parada', 'Contrataram e não começaram'], ['concluida', 'Concluídas']] as const).map(([id, n]) => <BotaoMini key={id} titulo={n} ativo={f === id} onPress={() => setF(id)} />)}</View>
        <TabelaAdmin testID="tabela-implantacao" linhas={vis} onAbrir={(r: any) => router.push(`/admin/empresa/${r.id}` as any)} ordemInicial={{ coluna: 'pct' }} vazio="Nenhuma empresa nesta situação." colunas={[
          { id: 'nome', titulo: 'Empresa', largura: 220, render: (r) => r.nome, valor: (r) => r.nome },
          { id: 'pct', titulo: 'Conclusão', largura: 130, render: (r) => <Selo texto={`${r.pct}%`} tom={r.pct === 100 ? 'ok' : r.pct < 50 ? 'aviso' : 'neutro'} />, valor: (r) => r.pct },
          { id: 'prox', titulo: 'Etapa atual', largura: 300, render: (r) => <Text style={{ color: t.fg }}>{r.proxima}</Text>, valor: (r) => r.proxima },
          { id: 'cad', titulo: 'Cadastro', largura: 110, render: (r) => fData(r.criado), valor: (r) => r.criado },
        ]} />
      </Estado>
    </Pagina>
  );
}
