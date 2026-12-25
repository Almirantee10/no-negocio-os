import React from 'react';
import { useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { FUNCIONALIDADE } from '../../src/lib/adminCentral';
import { BarrasContagem, Estado, Pagina, Painel, TabelaAdmin, fData } from '../../src/components/admin/ui';

export default function Funcionalidades() {
  const perm = useAdminPerm(); const q = useAdminRpc<any>('funcionalidades', 'admin_funcionalidades', {}, pode(perm.data, 'empresas.ver'));
  const total = Number(q.data?.empresas_total ?? 0); const itens = ((q.data?.itens ?? []) as any[]).map((i) => ({ ...i, id: i.chave, nome: FUNCIONALIDADE[i.chave] ?? i.chave, adesao: total ? Math.round((i.empresas / total) * 100) : 0 }));
  return (
    <Pagina titulo="Utilização das funcionalidades" sub="Quais ferramentas as empresas usam, contando registros criados. Estoque ainda não existe na plataforma.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <Painel titulo="Adesão entre as empresas cadastradas (%)"><BarrasContagem itens={itens.map((i) => [i.nome, i.adesao] as [string, number])} formato={(n) => `${n}%`} /></Painel>
        <Painel titulo="Registros nos últimos 30 dias"><BarrasContagem itens={itens.map((i) => [i.nome, Number(i.registros_30d)] as [string, number])} /></Painel>
        <TabelaAdmin testID="tabela-funcionalidades" linhas={itens} ordemInicial={{ coluna: 'reg', desc: true }} colunas={[
          { id: 'nome', titulo: 'Funcionalidade', largura: 240, render: (i) => i.nome, valor: (i) => i.nome },
          { id: 'emp', titulo: 'Empresas que usam', largura: 140, render: (i) => String(i.empresas), valor: (i) => i.empresas },
          { id: 'ad', titulo: 'Adesão', largura: 90, render: (i) => `${i.adesao}%`, valor: (i) => i.adesao },
          { id: 'usr', titulo: 'Usuários', largura: 100, render: (i) => (i.usuarios ? String(i.usuarios) : '—'), valor: (i) => i.usuarios },
          { id: 'reg', titulo: 'Registros', largura: 100, render: (i) => String(i.registros), valor: (i) => i.registros },
          { id: 'r7', titulo: '7 dias', largura: 80, render: (i) => String(i.registros_7d), valor: (i) => i.registros_7d },
          { id: 'r30', titulo: '30 dias', largura: 80, render: (i) => String(i.registros_30d), valor: (i) => i.registros_30d },
          { id: 'ult', titulo: 'Última utilização', largura: 130, render: (i) => fData(i.ultimo), valor: (i) => i.ultimo },
        ]} />
      </Estado>
    </Pagina>
  );
}
