import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminLinhas, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { regiaoDe, contarPor } from '../../src/lib/adminMapa';
import { BarrasMensais } from '../../src/components/Graficos';
import { BarrasContagem, Estado, GradeAuto, Kpi, Pagina, Painel, TabelaAdmin, fData } from '../../src/components/admin/ui';

const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
export default function UsoOs() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<any>('uso-os', 'admin_uso_os', {}, pode(perm.data, 'empresas.ver')); const linhas = useAdminLinhas();
  const [dias] = useState(() => Math.max(1, new Date().getDate()));
  const mapa = useMemo(() => new Map((linhas.data ?? []).map((l) => [l.id, l])), [linhas.data]);
  const d = q.data; const tot = d?.totais; const emp: any[] = d?.empresas ?? [];
  const comNome = emp.map((e) => { const l = mapa.get(e.id); return { ...e, nome: l?.nome_fantasia || l?.nome || '—', uf: l?.uf ?? '', cidade: l?.cidade ?? '', segmento: (l?.segmento ?? [])[0] ?? 'Não informado', usuarios: l?.usuarios ?? 0 }; });
  const nEmp = (linhas.data ?? []).length || 1;
  return (
    <Pagina titulo="Utilização das ordens de serviço" sub="Números de toda a plataforma. O conteúdo das O.S., fotos, assinaturas e dados dos clientes finais não são exibidos.">
      <Estado carregando={q.isLoading || linhas.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        {tot ? <>
          <GradeAuto min={160}>
            <Kpi rotulo="O.S. criadas (total)" valor={String(tot.total)} />
            <Kpi rotulo="Hoje" valor={String(tot.hoje)} /><Kpi rotulo="Nesta semana" valor={String(tot.semana)} /><Kpi rotulo="Neste mês" valor={String(tot.mes)} sub={`média ${(tot.mes / dias).toFixed(1).replace('.', ',')} por dia`} />
            <Kpi rotulo="Em aberto" valor={String(tot.abertas)} /><Kpi rotulo="Finalizadas" valor={String(tot.finalizadas)} tom="ok" sub={`taxa ${pct(tot.finalizadas, tot.total)}`} />
            <Kpi rotulo="Canceladas" valor={String(tot.canceladas)} sub={`taxa ${pct(tot.canceladas, tot.total)}`} />
            <Kpi rotulo="Média por empresa" valor={(tot.total / nEmp).toFixed(1).replace('.', ',')} />
            <Kpi rotulo="Tempo médio até finalizar" valor={tot.tempo_medio_h == null ? '—' : `${String(tot.tempo_medio_h).replace('.', ',')} h`} />
          </GradeAuto>
          <GradeAuto min={360}>
            <Painel titulo="Evolução mensal (12 meses)"><BarrasMensais dados={(d.meses as any[]).map((m) => ({ mes: m.mes, os: m.n }))} series={[{ chave: 'os', rotulo: 'O.S. criadas', cor: t.primary }]} /></Painel>
            <Painel titulo="Situação das O.S."><BarrasContagem itens={(d.status as any[]).map((s) => [String(s.status).replace(/_/g, ' '), s.n] as [string, number])} /></Painel>
            <Painel titulo="O.S. por segmento"><BarrasContagem itens={contarPor(comNome, (e) => e.segmento, (e) => e.total)} /></Painel>
            <Painel titulo="O.S. por estado"><BarrasContagem itens={contarPor(comNome, (e) => e.uf, (e) => e.total)} /></Painel>
            <Painel titulo="O.S. por região"><BarrasContagem itens={contarPor(comNome, (e) => regiaoDe(e.uf), (e) => e.total)} /></Painel>
            <Painel titulo="O.S. por cidade"><BarrasContagem itens={contarPor(comNome, (e) => (e.cidade ? `${e.cidade}/${e.uf}` : null), (e) => e.total).slice(0, 10)} /></Painel>
          </GradeAuto>
          <Painel titulo="Empresas que mais utilizam">
            {comNome.length ? <TabelaAdmin testID="tabela-uso-os" linhas={comNome.map((e) => ({ ...e, id: e.id }))} onAbrir={(e: any) => router.push(`/admin/empresa/${e.id}` as any)} ordemInicial={{ coluna: 'total', desc: true } as any} colunas={[
              { id: 'nome', titulo: 'Empresa', largura: 220, render: (e: any) => e.nome, valor: (e: any) => e.nome },
              { id: 'total', titulo: 'O.S. criadas', largura: 110, render: (e: any) => String(e.total), valor: (e: any) => e.total },
              { id: 'mes', titulo: 'No mês', largura: 90, render: (e: any) => String(e.mes), valor: (e: any) => e.mes },
              { id: 'perc', titulo: 'Finalização', largura: 100, render: (e: any) => pct(e.finalizadas, e.total), valor: (e: any) => (e.total ? e.finalizadas / e.total : 0) },
              { id: 'canc', titulo: 'Canceladas', largura: 100, render: (e: any) => String(e.canceladas), valor: (e: any) => e.canceladas },
              { id: 'user', titulo: 'O.S. por usuário', largura: 120, render: (e: any) => (e.usuarios ? (e.total / e.usuarios).toFixed(1).replace('.', ',') : '—') },
              { id: 'ultima', titulo: 'Última O.S.', largura: 110, render: (e: any) => fData(e.ultima), valor: (e: any) => e.ultima },
            ] as any} /> : <Text style={{ color: t.muted }}>Nenhuma O.S. criada ainda.</Text>}
          </Painel>
        </> : null}
      </Estado>
    </Pagina>
  );
}
