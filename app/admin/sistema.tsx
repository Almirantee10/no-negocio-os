import React from 'react';
import { Text } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { bytes } from '../../src/lib/adminCentral';
import { Estado, GradeAuto, Kpi, Pagina, Painel, BarrasContagem, fDataHora } from '../../src/components/admin/ui';

export default function Sistema() {
  const t = useTheme(); const perm = useAdminPerm(); const q = useAdminRpc<any>('saude', 'admin_saude', {}, pode(perm.data, 'empresas.ver')); const d = q.data;
  return (
    <Pagina titulo="Saúde do sistema" sub="Somente indicadores medidos de verdade. O que ainda não é monitorado aparece como indisponível.">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        {d ? <>
          <GradeAuto min={190}>
            <Kpi rotulo="Banco de dados" valor={d.banco_ok ? 'Respondendo' : 'Falha'} tom={d.banco_ok ? 'ok' : 'erro'} sub={`Verificado ${fDataHora(d.agora)}`} />
            <Kpi rotulo="Armazenamento de arquivos" valor={bytes(Number(d.armazenamento_bytes))} sub={`${d.arquivos} arquivo(s)`} />
            <Kpi rotulo="Falhas de integração (7 dias)" valor={String(d.falhas_7d)} tom={d.falhas_7d > 0 ? 'erro' : 'ok'} sub={d.ultima_falha ? `Última: ${fDataHora(d.ultima_falha)}` : 'Nenhuma registrada'} />
            <Kpi rotulo="Último evento do Asaas" valor={d.ultimo_pagamento_asaas ? fDataHora(d.ultimo_pagamento_asaas) : '—'} sub={`${d.pagamentos_pendentes} cobrança(s) pendente(s)/vencida(s)`} />
          </GradeAuto>
          {d.falhas_por_origem?.length ? <Painel titulo="Falhas por origem (7 dias)"><BarrasContagem itens={d.falhas_por_origem.map((x: any) => [x.origem, x.n] as [string, number])} /></Painel> : null}
          <Painel titulo="Ainda não monitorados">
            {['Disponibilidade do aplicativo e tempo médio de resposta', 'Erros de autenticação e de sincronização', 'Falhas na geração de PDF', 'Status do envio de e-mails', 'Último backup confirmado', 'Versão atual do aplicativo'].map((x) => <Text key={x} style={{ color: t.muted }}>• {x}: indicador indisponível (sem integração de monitoramento).</Text>)}
          </Painel>
        </> : null}
      </Estado>
    </Pagina>
  );
}
