import React from 'react';
import { Linking } from 'react-native';
import { useAdminPerm, useAdminRpc, pode } from '../../src/lib/queries/admin';
import { Estado, GradeAuto, Kpi, Pagina, Painel, Selo, TabelaAdmin, fData } from '../../src/components/admin/ui';
import { BotaoMini } from '../../src/components/admin/ui';
import { formatBRL } from '../../src/lib/money';
import { ROTULO_REEMBOLSO } from '../../src/lib/garantia';
import { Text } from 'react-native';

const TOM: Record<string, any> = { recebida: 'neutro', assinatura_cancelada: 'neutro', reembolso_solicitado: 'aviso', reembolso_processando: 'aviso', reembolso_concluido: 'ok', falha: 'erro' };
// Acompanhamento de cancelamentos e reembolsos. Não há opção de negar um reembolso garantido: falhas são corrigidas e reprocessadas.
export default function Reembolsos() {
  const perm = useAdminPerm(); const q = useAdminRpc<any>('reembolsos', 'admin_reembolsos', {}, pode(perm.data, 'financeiro.ver'));
  const k = q.data?.kpis; const taxa = q.data?.clientes_pagos ? Math.round(((k?.recebidas ?? 0) / q.data.clientes_pagos) * 1000) / 10 : 0;
  return (
    <Pagina titulo="Cancelamentos e reembolsos" sub="Garantia de 7 dias. O reembolso só é marcado como concluído quando o Asaas confirma.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={160}>
          <Kpi rotulo="Solicitações recebidas" valor={String(k?.recebidas ?? 0)} />
          <Kpi rotulo="Dentro da garantia" valor={String(k?.dentro_garantia ?? 0)} />
          <Kpi rotulo="Após a garantia" valor={String(k?.apos_garantia ?? 0)} />
          <Kpi rotulo="Reembolsos pendentes" valor={String(k?.pendentes ?? 0)} tom={(k?.pendentes ?? 0) > 0 ? 'aviso' : 'neutro'} />
          <Kpi rotulo="Reembolsos concluídos" valor={String(k?.concluidos ?? 0)} tom="ok" />
          <Kpi rotulo="Falhas de processamento" valor={String(k?.falhas ?? 0)} tom={(k?.falhas ?? 0) > 0 ? 'erro' : 'neutro'} />
          <Kpi rotulo="Valor total reembolsado" valor={formatBRL(Number(k?.valor_reembolsado ?? 0))} />
          <Kpi rotulo="Taxa de cancelamento" valor={`${taxa}%`} sub="sobre contratações pagas" />
        </GradeAuto>
        {(k?.motivos ?? []).length ? <Painel titulo="Motivos informados">{k.motivos.map((m: any) => <Text key={m.motivo} style={{ fontSize: 14 }}>{m.n}× {m.motivo}</Text>)}</Painel> : null}
        <TabelaAdmin testID="tabela-reembolsos" linhas={q.data?.itens ?? []} vazio="Nenhuma solicitação ainda." colunas={[
          { id: 'protocolo', titulo: 'Protocolo', largura: 130, render: (r: any) => r.protocolo, valor: (r: any) => r.protocolo },
          { id: 'empresa', titulo: 'Empresa / responsável', largura: 220, render: (r: any) => `${r.empresa_nome ?? '—'} · ${r.nome ?? ''}`, valor: (r: any) => r.empresa_nome ?? '' },
          { id: 'plano', titulo: 'Plano', largura: 80, render: (r: any) => String(r.plano_codigo ?? '').toUpperCase(), valor: (r: any) => r.plano_codigo ?? '' },
          { id: 'valor', titulo: 'Valor pago', largura: 100, render: (r: any) => formatBRL(Number(r.valor ?? 0)), valor: (r: any) => Number(r.valor ?? 0) },
          { id: 'forma', titulo: 'Forma', largura: 90, render: (r: any) => (r.forma === 'PIX' ? 'Pix' : 'Cartão'), valor: (r: any) => r.forma ?? '' },
          { id: 'tipo', titulo: 'Tipo', largura: 120, render: (r: any) => (r.tipo === 'reembolso_garantia' ? 'Garantia 7 dias' : 'Cancelamento'), valor: (r: any) => r.tipo },
          { id: 'status', titulo: 'Status', largura: 190, render: (r: any) => <Selo texto={ROTULO_REEMBOLSO[r.status] ?? r.status} tom={TOM[r.status] ?? 'neutro'} />, valor: (r: any) => r.status },
          { id: 'quando', titulo: 'Solicitado em', largura: 110, render: (r: any) => fData(r.solicitado_em), valor: (r: any) => r.solicitado_em },
          { id: 'asaas', titulo: 'Transação Asaas', largura: 150, render: (r: any) => r.asaas_payment_id ?? '—', valor: (r: any) => r.asaas_payment_id ?? '' },
          { id: 'hist', titulo: 'Histórico', largura: 320, render: (r: any) => (r.historico ?? []).map((h: any) => `${fData(h.em)}: ${h.texto}`).join(' · ') + (r.erro ? ` · Erro: ${r.erro}` : '') },
          { id: 'comp', titulo: 'Comprovante', largura: 120, render: (r: any) => (r.comprovante_url ? <BotaoMini titulo="Abrir" onPress={() => void Linking.openURL(r.comprovante_url)} /> : '—') },
        ]} />
      </Estado>
    </Pagina>
  );
}
