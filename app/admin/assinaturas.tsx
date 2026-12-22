import React from 'react';
import { ListaEmpresas } from '../../src/components/admin/ListaEmpresas';
// Situação financeira (cobrança) e situação de acesso aparecem separadas na ficha de cada cliente.
export default function Assinaturas() {
  return <ListaEmpresas titulo="Assinaturas" sub="Mensalidades contratadas, vencimentos e inadimplência." presets={['ativos', 'vence_hoje', 'vence_7', 'vence_15', 'vencidas', 'aguardando', 'canceladas', 'cortesias', 'liberacoes']} presetPadrao="ativos"
    colunasPadrao={['nome', 'proprietario', 'whatsapp', 'email', 'mensalidade', 'status', 'ult_pag', 'venc', 'atraso']} />;
}
