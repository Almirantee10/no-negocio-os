import React from 'react';
import { ListaEmpresas } from '../../src/components/admin/ListaEmpresas';
export default function Liberacoes() {
  return <ListaEmpresas titulo="Liberações e cortesias" sub="Empresas com acesso concedido manualmente pela administração." presets={['cortesias', 'liberacoes', 'cortesia_fim']} presetPadrao="cortesias"
    colunasPadrao={['nome', 'proprietario', 'whatsapp', 'status', 'venc', 'ult_acesso']} />;
}
