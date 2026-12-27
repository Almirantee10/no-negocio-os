import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../lib/useTheme';
import { funcaoAdmin, useAdminRpc } from '../../lib/queries/admin';
import { formatBRL } from '../../lib/money';
import { BotaoMini, Painel, Par, Selo, fData, fDataHora } from './ui';

const ROTULO: Record<string, string> = { confirmado: 'Confirmado', pendente: 'Pendente', aguardando_pagamento: 'Aguardando pagamento', cancelado: 'Cancelado', estornado: 'Estornado', recusado: 'Recusado', ativa: 'Ativa', vencida: 'Vencida', suspensa: 'Suspensa', cancelada: 'Cancelada', teste_expirado: 'Teste expirado', ACTIVE: 'Ativa', INACTIVE: 'Inativa', EXPIRED: 'Expirada', ativada: 'Conta ativada', aguardando_ativacao: 'Aguardando ativação', concluido: 'Concluído', em_preenchimento: 'Em preenchimento', enviado: 'Enviado', falhou: 'Falhou' };
const rot = (v?: string | null) => (v ? ROTULO[v] ?? v : '—');

// Central Administrativa: situação financeira real da contratação (Asaas → app → CRM), divergências, sincronização manual e histórico.
export function PainelIntegracao({ empresaId, podeAgir }: { empresaId: string; podeAgir: boolean }) {
  const t = useTheme();
  const f = useAdminRpc<any>(`ctr-${empresaId}`, 'admin_contratacao_ficha', { p_empresa: empresaId });
  const [verHist, setVerHist] = useState(false);
  const h = useAdminRpc<any[]>(`ctr-hist-${empresaId}`, 'admin_integracao_historico', { p_empresa: empresaId }, verHist);
  const [ocupado, setOcupado] = useState<string | null>(null); const [msg, setMsg] = useState<{ ok?: string; erro?: string } | null>(null);
  const d = f.data;
  if (!d?.contratacao) return null;
  const rodar = async (acao: string, ok: string) => {
    setOcupado(acao); setMsg(null);
    try { await funcaoAdmin({ acao, empresa_id: empresaId }); setMsg({ ok }); await f.refetch(); if (verHist) await h.refetch(); } catch (e: any) { setMsg({ erro: e.message }); } finally { setOcupado(null); }
  };
  const div: string[] = d.divergencias ?? [];
  return (
    <Painel titulo="Contratação e integração financeira">
      {div.length ? <View testID="alerta-divergencia" style={{ backgroundColor: '#DC26261A', borderColor: '#DC262655', borderWidth: 1, borderRadius: 10, padding: 10, gap: 4 }}>
        <Text style={{ color: '#DC2626', fontWeight: '800' }}>Divergência encontrada</Text>
        {div.map((x) => <Text key={x} style={{ color: t.fg }}>• {x}</Text>)}</View> : <Selo texto="Tudo sincronizado" tom="ok" />}
      <Par r="Pagamento" v={rot(d.status_pagamento)} /><Par r="Assinatura no aplicativo" v={rot(d.status_assinatura_app)} /><Par r="Assinatura no Asaas" v={rot(d.status_assinatura_asaas)} />
      <Par r="Plano" v={String(d.plano ?? '').toUpperCase()} /><Par r="Valor recebido" v={d.valor_recebido != null ? formatBRL(d.valor_recebido) : '—'} /><Par r="Próximo vencimento" v={fData(d.proximo_vencimento)} />
      <Par r="Cobrança (Asaas)" v={d.cobranca_id} /><Par r="Assinatura (Asaas)" v={d.assinatura_id} /><Par r="Pagamento confirmado em" v={fDataHora(d.pago_em)} /><Par r="Última sincronização" v={fDataHora(d.ultima_sync_em)} />
      <Par r="Conta do cliente" v={rot(d.status_conta)} /><Par r="Cadastro da empresa" v={rot(d.status_cadastro)} />
      <Par r="E-mail de ativação" v={`${rot(d.email_status)}${d.email_enviado_em ? ' · ' + fDataHora(d.email_enviado_em) : ''}${d.reenvios ? ` · ${d.reenvios} reenvio(s)` : ''}`} />
      <Par r="Sincronização com o CRM" v={`${d.crm_status === 'ok' ? 'Sincronizado' : d.crm_status === 'falhou' ? 'Falhou' : 'Pendente'} · ${d.crm_tentativas ?? 0} tentativa(s)${d.crm_sync_em ? ' · ' + fDataHora(d.crm_sync_em) : ''}`} />
      {d.crm_erro ? <Par r="Erro do CRM" v={d.crm_erro} /> : null}{d.email_erro ? <Par r="Erro do e-mail" v={d.email_erro} /> : null}{d.ultimo_erro ? <Par r="Último erro" v={d.ultimo_erro} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
        {podeAgir ? <BotaoMini titulo={ocupado === 'sincronizar_asaas' ? 'Sincronizando…' : 'Sincronizar assinatura com Asaas'} icone="sync-outline" onPress={() => rodar('sincronizar_asaas', 'Sincronização concluída e registrada no histórico.')} testID="a-sincronizar" /> : null}
        {podeAgir ? <BotaoMini titulo={ocupado === 'reenviar_ativacao' ? 'Enviando…' : 'Reenviar e-mail de ativação'} icone="mail-outline" onPress={() => rodar('reenviar_ativacao', 'E-mail de ativação reenviado.')} testID="a-reenviar-ativacao" /> : null}
        <BotaoMini titulo={verHist ? 'Ocultar histórico de integração' : 'Consultar histórico de integração'} icone="time-outline" onPress={() => setVerHist((v) => !v)} testID="a-hist-integracao" />
      </View>
      {msg?.ok ? <Text style={{ color: '#16A34A', fontWeight: '700' }}>{msg.ok}</Text> : null}{msg?.erro ? <Text style={{ color: '#DC2626', fontWeight: '700' }}>{msg.erro}</Text> : null}
      {verHist ? <View style={{ gap: 6, marginTop: 6 }}>
        {(h.data ?? []).length === 0 ? <Text style={{ color: t.fg }}>{h.isLoading ? 'Carregando…' : 'Nenhum registro.'}</Text> : (h.data ?? []).map((x: any, i: number) => (
          <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: x.ok ? '#16A34A' : '#DC2626', paddingLeft: 8 }}>
            <Text style={{ color: t.fg, fontWeight: '700' }}>{fDataHora(x.em)} · {x.origem} · {x.evento}</Text>
            <Text style={{ color: t.fg }}>{x.detalhe}</Text>
            {x.meta ? <Text style={{ color: t.muted ?? t.fg, fontSize: 12 }}>{[x.meta.pagamento && `cobrança ${x.meta.pagamento}`, x.meta.assinatura && `assinatura ${x.meta.assinatura}`, x.meta.tentativa && `tentativa ${x.meta.tentativa}`, x.meta.status_anterior && `antes: ${typeof x.meta.status_anterior === 'string' ? x.meta.status_anterior : JSON.stringify(x.meta.status_anterior)}`, x.meta.status_novo && `depois: ${typeof x.meta.status_novo === 'string' ? x.meta.status_novo : JSON.stringify(x.meta.status_novo)}`].filter(Boolean).join(' · ')}</Text> : null}
          </View>))}</View> : null}
    </Painel>
  );
}
