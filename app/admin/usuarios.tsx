import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminLinhas, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { BarrasContagem, Caixa, Estado, GradeAuto, Kpi, Pagina, Painel, Selo, TabelaAdmin, fData } from '../../src/components/admin/ui';
import { contarPor } from '../../src/lib/adminMapa';
import { diasDesde } from '../../src/lib/admin';

const PAPEL: Record<string, string> = { proprietario: 'Administrador da empresa', gestor: 'Gestor', tecnico: 'Técnico', atendente: 'Atendente' };
export default function Usuarios() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<any[]>('usuarios', 'admin_usuarios', {}, pode(perm.data, 'empresas.ver')); const linhas = useAdminLinhas(); const [busca, setBusca] = useState('');
  const mapa = useMemo(() => new Map((linhas.data ?? []).map((l) => [l.id, l])), [linhas.data]);
  const rows = useMemo(() => (q.data ?? []).map((u) => ({ ...u, id: u.user_id + u.empresa_id, empresa: mapa.get(u.empresa_id)?.nome_fantasia || mapa.get(u.empresa_id)?.nome || '—', uf: mapa.get(u.empresa_id)?.uf ?? '', plano: mapa.get(u.empresa_id)?.plano ?? '—' })), [q.data, mapa]);
  const vis = rows.filter((u) => !busca.trim() || `${u.nome} ${u.email} ${u.empresa}`.toLowerCase().includes(busca.trim().toLowerCase()));
  const ativos = (d: number) => rows.filter((u) => u.ultimo_acesso && (diasDesde(u.ultimo_acesso) ?? 999) < d).length;
  return (
    <Pagina titulo="Usuários da plataforma" sub="Todos os usuários cadastrados nas empresas. Senhas nunca são exibidas.">
      <Estado carregando={q.isLoading || linhas.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={160}>
          <Kpi rotulo="Usuários cadastrados" valor={String(rows.length)} /><Kpi rotulo="Ativos hoje" valor={String(ativos(1))} tom="ok" /><Kpi rotulo="Ativos em 7 dias" valor={String(ativos(7))} /><Kpi rotulo="Ativos em 30 dias" valor={String(ativos(30))} />
          <Kpi rotulo="Inativos (30 dias)" valor={String(rows.length - ativos(30))} /><Kpi rotulo="Média por empresa" valor={(rows.length / Math.max(1, new Set(rows.map((r) => r.empresa_id)).size)).toFixed(1).replace('.', ',')} />
        </GradeAuto>
        <GradeAuto min={340}><Painel titulo="Por função"><BarrasContagem itens={contarPor(rows, (u) => PAPEL[u.papel] ?? u.papel)} /></Painel><Painel titulo="Por plano"><BarrasContagem itens={contarPor(rows, (u) => u.plano)} /></Painel></GradeAuto>
        <Caixa valor={busca} onChange={setBusca} placeholder="Buscar por nome, e-mail ou empresa" testID="usuarios-busca" />
        <TabelaAdmin testID="tabela-usuarios" linhas={vis} onAbrir={(u: any) => router.push(`/admin/empresa/${u.empresa_id}` as any)} ordemInicial={{ coluna: 'ult', desc: true }} colunas={[
          { id: 'nome', titulo: 'Nome', largura: 180, render: (u) => u.nome ?? '—', valor: (u) => u.nome },
          { id: 'emp', titulo: 'Empresa', largura: 200, render: (u) => u.empresa, valor: (u) => u.empresa },
          { id: 'email', titulo: 'E-mail', largura: 220, render: (u) => u.email ?? '—' },
          { id: 'papel', titulo: 'Função', largura: 160, render: (u) => `${PAPEL[u.papel] ?? u.papel}${u.atende && u.papel !== 'tecnico' ? ' + técnico' : ''}`, valor: (u) => u.papel },
          { id: 'st', titulo: 'Status', largura: 90, render: (u) => <Selo texto={u.ativo ? 'Ativo' : 'Inativo'} tom={u.ativo ? 'ok' : 'neutro'} />, valor: (u) => (u.ativo ? 1 : 0) },
          { id: 'cad', titulo: 'Cadastro', largura: 100, render: (u) => fData(u.criado_em), valor: (u) => u.criado_em },
          { id: 'ult', titulo: 'Último acesso', largura: 120, render: (u) => fData(u.ultimo_acesso), valor: (u) => u.ultimo_acesso },
          { id: 'os', titulo: 'O.S. criadas', largura: 100, render: (u) => String(u.os_criadas), valor: (u) => u.os_criadas },
        ]} />
        <Text style={{ color: t.muted, fontSize: 12 }}>Quantidade de acessos, dispositivos e O.S. finalizadas por usuário ainda não são registrados pela plataforma e, por isso, não são exibidos. Ações como suspender ou recuperar acesso são feitas na ficha da empresa.</Text>
      </Estado>
    </Pagina>
  );
}
