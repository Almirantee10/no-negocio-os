import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../src/lib/supabase';
import { useSessao } from '../src/lib/queries/sessao';
import { formatBRL } from '../src/lib/money';
import { Cabecalho, Cartao, Carregando, Erro, Tela, Texto, Titulo } from '../src/components/ui';

const STATUS: Record<string, string> = { trial: 'Período de teste', ativa: 'Ativa', bloqueada: 'Bloqueada', cancelada: 'Cancelada' };
const dias = (iso: string | null) => (iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000)) : null);

// Minha assinatura: plano atual, situação e limites. A cobrança online ainda não está ativa: os planos são só informativos.
export default function Assinatura() {
  const { empresa } = useSessao() as any;
  const q = useQuery({ queryKey: ['assinatura', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const [a, p] = await Promise.all([supabase.from('assinaturas').select('status,trial_fim,periodo_fim,planos(nome,preco_mensal,max_usuarios,max_os_mes)').eq('empresa_id', empresa.id).maybeSingle(), supabase.from('planos').select('codigo,nome,preco_mensal,max_usuarios,max_os_mes').eq('ativo', true).order('preco_mensal')]);
    if (a.error || p.error) throw new Error('falha'); return { a: a.data as any, planos: (p.data ?? []) as any[] }; } });
  if (q.isLoading) return <Tela><Cabecalho titulo="Minha assinatura" /><Carregando /></Tela>;
  if (q.error || !q.data) return <Tela><Cabecalho titulo="Minha assinatura" /><Erro mensagem="Não foi possível carregar a assinatura." onTentar={() => q.refetch()} /></Tela>;
  const { a, planos } = q.data; const pl = a?.planos; const restam = a?.status === 'trial' ? dias(a.trial_fim) : null;
  return (
    <Tela>
      <Cabecalho titulo="Minha assinatura" />
      {a ? <Cartao testID="assinatura-atual">
        <Texto muted>Plano atual</Texto>
        <Texto style={{ fontWeight: '800', fontSize: 20 }}>{pl?.nome ?? '—'}</Texto>
        <Texto>Situação: {STATUS[a.status] ?? a.status}</Texto>
        {restam != null ? <Texto testID="assinatura-dias">{restam === 0 ? 'O teste termina hoje.' : `Restam ${restam} dia${restam > 1 ? 's' : ''} de teste.`}</Texto> : null}
        {a.periodo_fim ? <Texto muted>Período até {new Date(a.periodo_fim).toLocaleDateString('pt-BR')}</Texto> : null}
        {pl ? <Texto muted>Até {pl.max_usuarios} usuário(s) · {pl.max_os_mes ? `${pl.max_os_mes} O.S. por mês` : 'O.S. ilimitadas'}</Texto> : null}
      </Cartao> : <Texto muted>Nenhuma assinatura encontrada.</Texto>}
      <Titulo>Planos</Titulo>
      {planos.map((p) => (
        <Cartao key={p.codigo}>
          <Texto style={{ fontWeight: '700' }}>{p.nome} · {Number(p.preco_mensal) ? `${formatBRL(Number(p.preco_mensal))}/mês` : 'Grátis'}</Texto>
          <Texto muted>Até {p.max_usuarios} usuário(s) · {p.max_os_mes ? `${p.max_os_mes} O.S. por mês` : 'O.S. ilimitadas'}</Texto>
        </Cartao>))}
      <Texto muted>A contratação e o pagamento online ainda não estão disponíveis. Para trocar de plano, fale com o suporte.</Texto>
    </Tela>
  );
}
