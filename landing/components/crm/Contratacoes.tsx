'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react';

type Grupo = 'nao_pagou' | 'pagou' | 'estorno_pendente' | 'estornado' | 'outros';
const GRUPOS: [Grupo, string][] = [['nao_pagou', 'Gerou e não pagou'], ['pagou', 'Pagou'], ['estorno_pendente', 'Estorno pendente'], ['estornado', 'Estornado'], ['outros', 'Recusado / cancelado']];
const REEMB: Record<string, string> = { recebida: 'Solicitação recebida', assinatura_cancelada: 'Assinatura cancelada', reembolso_solicitado: 'Reembolso solicitado', reembolso_processando: 'Reembolso em processamento', reembolso_concluido: 'Reembolso concluído', falha: 'Falha no processamento' };
const ATIV: Record<string, string> = { aguardando_pagamento: 'Aguardando pagamento', pago_provisionando: 'Pagou, preparando a conta', email_enviado: 'Pagou, falta criar a conta', conta_ativada: 'Conta criada', cadastro_concluido: 'Cadastro concluído', revisao_manual: 'Revisão manual' };
const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',');
const dt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const tempo = (h: number) => (h < 1 ? 'há menos de 1 h' : h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`);

// Quem gerou a cobrança e não pagou, e quem pagou. Fonte única: contratações do sistema (mesma do painel de administrador).
export function Contratacoes({ carregar, tick }: { carregar: () => Promise<any>; tick: number }) {
  const [d, setD] = useState<any>(null); const [erro, setErro] = useState(''); const [g, setG] = useState<Grupo>('nao_pagou');
  useEffect(() => { let vivo = true; setErro(''); carregar().then((r) => vivo && setD(r)).catch((e) => vivo && setErro(e.message || 'Não foi possível carregar.')); return () => { vivo = false; }; }, [carregar, tick]);
  if (erro) return <p className="erro">{erro}</p>; if (!d) return <p className="mut">Carregando…</p>;
  const k = d.kpis; const itens = d.itens.filter((r: any) => r.grupo === g);
  const kpi = (n: string, v: any, sub?: string, ir?: Grupo) => <div className="kpi" key={n} style={ir ? { cursor: 'pointer' } : undefined} onClick={ir ? () => setG(ir) : undefined}><b>{v}</b><span>{n}</span>{sub ? <small>{sub}</small> : null}</div>;
  return (<>
    <div className="kpis">{[kpi('Gerou e não pagou', k.nao_pagaram, brl(k.valor_nao_pago) + ' em aberto', 'nao_pagou'), kpi('Pagou', k.pagaram, brl(k.valor_pago) + ' em mensalidades', 'pagou'), kpi('Pagou e não criou a conta', k.pagaram_sem_conta, undefined, 'pagou'), kpi('Estorno pendente', k.estorno_pendente, brl(k.valor_estorno_pendente) + ' a devolver', 'estorno_pendente'), kpi('Estornado', k.estornados, brl(k.valor_estornado) + ' devolvidos', 'estornado'), kpi('Conversão', `${k.conversao}%`, `${k.geraram} contratações geradas`)]}</div>
    <div className="filtros">{GRUPOS.map(([id, r]) => <button key={id} className={g === id ? 'b1' : 'b2'} onClick={() => setG(id)}>{r} ({d.itens.filter((x: any) => x.grupo === id).length})</button>)}</div>
    <div className="tabela"><table><thead><tr><th>Cliente</th><th>Plano</th><th>Valor</th><th>Forma</th><th>Situação</th><th>Estorno</th><th>Conta no sistema</th><th>Gerou em</th><th>Pagou em</th><th>Fatura</th></tr></thead><tbody>
      {itens.map((r: any) => <tr key={r.id}><td><b>{r.nome}</b><br /><small>{r.email}</small></td><td>{String(r.plano_codigo).toUpperCase()}</td><td>{brl(r.valor)}</td><td>{r.forma === 'PIX' ? 'Pix' : 'Cartão'}</td>
        <td>{r.grupo === 'nao_pagou' ? 'Não pagou' : r.grupo === 'pagou' ? 'Pagou' : r.grupo === 'estorno_pendente' ? 'Estorno pendente' : r.grupo === 'estornado' ? 'Estornado' : 'Recusado/cancelado'}</td><td>{r.reembolso_protocolo ? <>{r.reembolso_protocolo}<br /><small>{REEMB[r.reembolso_status] ?? r.reembolso_status}</small></> : '—'}</td><td>{r.grupo === 'pagou' ? ATIV[r.status_ativacao] ?? r.status_ativacao : '—'}</td>
        <td>{dt(r.criado_em)}<br /><small>{tempo(Number(r.horas))}</small></td><td>{dt(r.pago_em)}</td><td>{r.fatura_url ? <a href={r.fatura_url} target="_blank" rel="noreferrer">Abrir</a> : '—'}</td></tr>)}
      {!itens.length && <tr><td colSpan={10} className="mut">Nenhuma contratação neste grupo.</td></tr>}</tbody></table></div></>);
}
