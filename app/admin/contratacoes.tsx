import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminPerm, useAdminRpc, pode } from '../../src/lib/queries/admin';
import { BotaoMini, Estado, GradeAuto, Kpi, Pagina, Selo, TabelaAdmin, fData } from '../../src/components/admin/ui';
import { formatBRL } from '../../src/lib/money';
import { ROTULO_REEMBOLSO } from '../../src/lib/garantia';

type Grupo = 'nao_pagou' | 'pagou' | 'estorno_pendente' | 'estornado' | 'outros';
const GRUPOS: [Grupo, string][] = [['nao_pagou', 'Gerou e não pagou'], ['pagou', 'Pagou'], ['estorno_pendente', 'Estorno pendente'], ['estornado', 'Estornado'], ['outros', 'Recusado / cancelado']];
const TOM: Record<Grupo, any> = { nao_pagou: 'aviso', pagou: 'ok', estorno_pendente: 'aviso', estornado: 'neutro', outros: 'erro' };
const ATIV: Record<string, string> = { aguardando_pagamento: 'Aguardando pagamento', pago_provisionando: 'Pagou, preparando a conta', email_enviado: 'Pagou, falta criar a conta', conta_ativada: 'Conta criada', cadastro_concluido: 'Cadastro concluído', revisao_manual: 'Revisão manual' };
const tempo = (h: number) => (h < 1 ? 'há menos de 1 h' : h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`);

// Quem gerou a cobrança e não pagou, e quem pagou. Fonte única: tabela de contratações.
export default function Contratacoes() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<any>('contratacoes', 'admin_contratacoes', {}, pode(perm.data, 'financeiro.ver'));
  const [g, setG] = useState<Grupo>('nao_pagou'); const k = q.data?.kpis; const itens = (q.data?.itens ?? []).filter((r: any) => r.grupo === g);
  return (
    <Pagina titulo="Contratações e pagamentos" sub="Quem gerou a cobrança e ainda não pagou, e quem já pagou.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={170}>
          <Kpi rotulo="Gerou e não pagou" valor={String(k?.nao_pagaram ?? 0)} sub={formatBRL(Number(k?.valor_nao_pago ?? 0)) + ' em aberto'} tom={(k?.nao_pagaram ?? 0) > 0 ? 'aviso' : 'neutro'} onPress={() => setG('nao_pagou')} />
          <Kpi rotulo="Pagou" valor={String(k?.pagaram ?? 0)} sub={formatBRL(Number(k?.valor_pago ?? 0)) + ' em mensalidades'} tom="ok" onPress={() => setG('pagou')} />
          <Kpi rotulo="Pagou e não criou a conta" valor={String(k?.pagaram_sem_conta ?? 0)} tom={(k?.pagaram_sem_conta ?? 0) > 0 ? 'aviso' : 'neutro'} onPress={() => setG('pagou')} />
          <Kpi rotulo="Estorno pendente" valor={String(k?.estorno_pendente ?? 0)} sub={formatBRL(Number(k?.valor_estorno_pendente ?? 0)) + ' a devolver'} tom={(k?.estorno_pendente ?? 0) > 0 ? 'aviso' : 'neutro'} onPress={() => setG('estorno_pendente')} />
          <Kpi rotulo="Estornado" valor={String(k?.estornados ?? 0)} sub={formatBRL(Number(k?.valor_estornado ?? 0)) + ' devolvidos'} onPress={() => setG('estornado')} />
          <Kpi rotulo="Conversão" valor={`${k?.conversao ?? 0}%`} sub={`${k?.geraram ?? 0} contratações geradas`} />
        </GradeAuto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{GRUPOS.map(([id, r]) => <BotaoMini key={id} titulo={`${r} (${(q.data?.itens ?? []).filter((x: any) => x.grupo === id).length})`} ativo={g === id} onPress={() => setG(id)} />)}</View>
        {g === 'nao_pagou' ? <Text style={{ color: t.muted, fontSize: 13 }}>Dica: abra a fatura para conferir no Asaas ou chame o cliente pelo WhatsApp de atendimento. Cobranças vencidas e não pagas expiram sozinhas.</Text> : null}
        <TabelaAdmin testID="tabela-contratacoes" linhas={itens} vazio="Nenhuma contratação neste grupo." colunas={[
          { id: 'nome', titulo: 'Cliente', largura: 200, render: (r: any) => `${r.nome} · ${r.email}`, valor: (r: any) => r.nome },
          { id: 'plano', titulo: 'Plano', largura: 80, render: (r: any) => String(r.plano_codigo).toUpperCase(), valor: (r: any) => r.plano_codigo },
          { id: 'valor', titulo: 'Valor', largura: 100, render: (r: any) => formatBRL(Number(r.valor)), valor: (r: any) => Number(r.valor) },
          { id: 'forma', titulo: 'Forma', largura: 80, render: (r: any) => (r.forma === 'PIX' ? 'Pix' : 'Cartão'), valor: (r: any) => r.forma },
          { id: 'situacao', titulo: 'Situação', largura: 200, render: (r: any) => <Selo texto={r.grupo === 'nao_pagou' ? 'Não pagou' : r.grupo === 'pagou' ? 'Pagou' : r.grupo === 'estorno_pendente' ? 'Estorno pendente' : r.grupo === 'estornado' ? 'Estornado' : 'Recusado/cancelado'} tom={TOM[r.grupo as Grupo]} />, valor: (r: any) => r.grupo },
          { id: 'estorno', titulo: 'Estorno', largura: 220, render: (r: any) => (r.reembolso_protocolo ? `${r.reembolso_protocolo} · ${ROTULO_REEMBOLSO[r.reembolso_status] ?? r.reembolso_status}` : '—'), valor: (r: any) => r.reembolso_status ?? '' },
          { id: 'conta', titulo: 'Conta no sistema', largura: 200, render: (r: any) => (r.grupo === 'pagou' ? ATIV[r.status_ativacao] ?? r.status_ativacao : '—'), valor: (r: any) => r.status_ativacao },
          { id: 'gerou', titulo: 'Gerou em', largura: 150, render: (r: any) => `${fData(r.criado_em)} (${tempo(Number(r.horas))})`, valor: (r: any) => r.criado_em },
          { id: 'pagou', titulo: 'Pagou em', largura: 110, render: (r: any) => (r.pago_em ? fData(r.pago_em) : '—'), valor: (r: any) => r.pago_em ?? '' },
          { id: 'fatura', titulo: 'Fatura', largura: 100, render: (r: any) => (r.fatura_url ? <BotaoMini titulo="Abrir" onPress={() => void Linking.openURL(r.fatura_url)} /> : '—') },
        ]} />
      </Estado>
    </Pagina>
  );
}
