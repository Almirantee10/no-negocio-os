import { useSessao } from '../../src/lib/queries/sessao';
import React from 'react';
import { router } from 'expo-router';
import { diasDesde, statusEfetivo, useOrcamentos } from '../../src/lib/queries/orcamentos';
import { formatBRL } from '../../src/lib/money';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Botao, Cabecalho, Cartao, Carregando, EstadoVazio, Erro, Tela, Texto } from '../../src/components/ui';

export const ROTULO: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Enviado', visualizado: 'Visualizado', aprovado: 'Aprovado', recusado: 'Recusado', vencido: 'Vencido', convertido: 'Convertido em O.S.' };

export default function Orcamentos() {
  const { data, isLoading, error, refetch } = useOrcamentos(); const { pode } = useSessao(); const L = useLayout();
  return (
    <Tela>
      <Cabecalho titulo="Orçamentos" />
      {pode('orcamento.criar') ? <Botao titulo="+ Novo orçamento" onPress={() => router.push('/orcamentos/novo')} /> : null}
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar os orçamentos." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Nenhum orçamento" texto="Crie um orçamento e envie o link para o cliente aprovar." /> :
        L.desktop ? <Tabela testID="tabela-orcamentos" linhas={data as any[]} onAbrir={(o: any) => router.push(`/orcamentos/${o.id}`)} ordemInicial={{ coluna: 'numero', desc: true }} colunas={[
          { id: 'numero', titulo: 'Nº', largura: 70, render: (o: any) => `#${o.numero}`, valor: (o: any) => o.numero },
          { id: 'cliente', titulo: 'Cliente', flex: 3, render: (o: any) => o.cliente_nome, valor: (o: any) => o.cliente_nome },
          { id: 'status', titulo: 'Status', flex: 1.5, render: (o: any) => ROTULO[statusEfetivo(o)] ?? statusEfetivo(o), valor: (o: any) => statusEfetivo(o) },
          { id: 'total', titulo: 'Valor', flex: 1.2, alinhar: 'right', render: (o: any) => formatBRL(o.total), valor: (o: any) => o.total },
          { id: 'criado', titulo: 'Criado em', flex: 1.2, render: (o: any) => new Date(o.criado_em).toLocaleDateString('pt-BR'), valor: (o: any) => o.criado_em },
        ]} /> :
        data.map((o) => {
          const st = statusEfetivo(o); const parado = ['enviado', 'visualizado'].includes(st) ? diasDesde(o.criado_em) : 0;
          return (
            <Cartao key={o.id} onPress={() => router.push(`/orcamentos/${o.id}`)}>
              <Texto style={{ fontWeight: '700' }}>#{o.numero} · {o.cliente_nome}</Texto>
              <Texto muted>{ROTULO[st] ?? st} · {formatBRL(o.total)}</Texto>
              {parado >= 3 ? <Texto style={{ fontWeight: '700' }}>Sem resposta há {parado} dias — faça o acompanhamento</Texto> : null}
            </Cartao>);
        })}
    </Tela>
  );
}
