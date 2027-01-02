import React from 'react';
import { Tela } from '../../src/components/ui';
import { AutoCrud } from '../../src/components/AutoCrud';
import type { CampoAuto } from '../../src/lib/auto';
import { formatBRL } from '../../src/lib/money';

const CAMPOS: CampoAuto[] = [
  { id: 'nome', rotulo: 'Nome do serviço', tipo: 'texto', obrigatorio: true, max: 160 }, { id: 'codigo', rotulo: 'Código', tipo: 'texto', max: 30 }, { id: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 60 },
  { id: 'descricao', rotulo: 'Descrição', tipo: 'multilinha', max: 1000 }, { id: 'valor_padrao', rotulo: 'Valor padrão (R$)', tipo: 'numero', obrigatorio: true },
  { id: 'tempo_estimado_min', rotulo: 'Tempo estimado (minutos)', tipo: 'inteiro' }, { id: 'garantia_dias', rotulo: 'Garantia (dias)', tipo: 'inteiro' }, { id: 'comissao_pct', rotulo: 'Comissão (%)', tipo: 'numero' },
];
export default function Servicos() {
  return <Tela><AutoCrud tabela="auto_servicos" singular="serviço" campos={CAMPOS} titulo={(r) => r.nome}
    subtitulo={(r) => [r.categoria, formatBRL(Number(r.valor_padrao)), r.tempo_estimado_min ? `${r.tempo_estimado_min} min` : null, r.garantia_dias ? `garantia ${r.garantia_dias} dias` : null].filter(Boolean).join(' · ')}
    vazio="Nenhum serviço cadastrado ainda. Exemplos: troca de óleo, alinhamento, revisão de freios." /></Tela>;
}
