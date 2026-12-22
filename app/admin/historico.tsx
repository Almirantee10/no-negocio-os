import React, { useState } from 'react';
import { router } from 'expo-router';
import { useAdminRpc } from '../../src/lib/queries/admin';
import { Caixa, Estado, Pagina, Painel, TabelaAdmin, fDataHora } from '../../src/components/admin/ui';

export default function Historico() {
  const q = useAdminRpc<any[]>('historico', 'admin_historico_geral', { p_limite: 500 }); const [b, setB] = useState('');
  const n = b.trim().toLowerCase(); const linhas = (q.data ?? []).filter((h) => !n || [h.descricao, h.empresa, h.admin, h.tipo].join(' ').toLowerCase().includes(n)).map((h) => ({ ...h, id: String(h.id) }));
  return (
    <Pagina titulo="Histórico de atividades" sub="Tudo o que a administração fez: liberações, descontos, cancelamentos, contatos, alterações de cadastro e de planos.">
      <Painel><Caixa valor={b} onChange={setB} placeholder="Buscar por empresa, administrador ou ação" testID="hist-busca" /></Painel>
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <TabelaAdmin testID="tabela-historico" linhas={linhas} vazio="Nenhuma atividade registrada." onAbrir={(h: any) => h.empresa_id && router.push(`/admin/empresa/${h.empresa_id}` as any)} colunas={[
          { id: 'd', titulo: 'Data', largura: 150, render: (r: any) => fDataHora(r.criado_em), valor: (r: any) => r.criado_em }, { id: 'a', titulo: 'Administrador', largura: 200, render: (r: any) => r.admin ?? 'sistema', valor: (r: any) => r.admin },
          { id: 'e', titulo: 'Empresa', largura: 190, render: (r: any) => r.empresa ?? '(plataforma)', valor: (r: any) => r.empresa }, { id: 't', titulo: 'Tipo', largura: 130, render: (r: any) => r.tipo, valor: (r: any) => r.tipo }, { id: 'x', titulo: 'Ação', largura: 460, render: (r: any) => r.descricao }]} />
      </Estado>
    </Pagina>
  );
}
