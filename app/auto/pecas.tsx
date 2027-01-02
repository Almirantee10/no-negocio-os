import React from 'react';
import { Tela } from '../../src/components/ui';
import { AutoCrud } from '../../src/components/AutoCrud';
import type { CampoAuto } from '../../src/lib/auto';
import { formatBRL } from '../../src/lib/money';

const CAMPOS: CampoAuto[] = [
  { id: 'descricao', rotulo: 'Descrição', tipo: 'texto', obrigatorio: true, max: 200 }, { id: 'codigo_interno', rotulo: 'Código interno', tipo: 'texto', max: 40 },
  { id: 'codigo_fabricante', rotulo: 'Código do fabricante', tipo: 'texto', max: 60 }, { id: 'codigo_barras', rotulo: 'Código de barras', tipo: 'texto', max: 40 },
  { id: 'marca', rotulo: 'Marca', tipo: 'texto', max: 60 }, { id: 'categoria', rotulo: 'Categoria', tipo: 'texto', max: 60 }, { id: 'aplicacao', rotulo: 'Aplicação (veículos compatíveis)', tipo: 'texto', max: 300 },
  { id: 'unidade', rotulo: 'Unidade (un, L, kg…)', tipo: 'texto', obrigatorio: true, max: 10 },
  { id: 'preco_venda', rotulo: 'Preço de venda (R$)', tipo: 'numero', obrigatorio: true },
  { id: 'custo', rotulo: 'Custo de aquisição (R$)', tipo: 'numero', extra: true },
  { id: 'estoque_minimo', rotulo: 'Estoque mínimo', tipo: 'numero' }, { id: 'localizacao', rotulo: 'Localização no estoque', tipo: 'texto', max: 60 }, { id: 'garantia_dias', rotulo: 'Garantia (dias)', tipo: 'inteiro' },
];
export default function Pecas() {
  return <Tela><AutoCrud tabela="auto_pecas" singular="peça" campos={CAMPOS} extra={{ tabela: 'auto_pecas_custo', fk: 'peca_id', campo: 'custo', permissao: 'financeiro.ver' }}
    titulo={(r) => r.descricao}
    subtitulo={(r, ex) => [r.codigo_interno, r.marca, `Venda ${formatBRL(Number(r.preco_venda))}`, ex[r.id] ? `Custo ${formatBRL(Number(ex[r.id].custo))}` : null].filter(Boolean).join(' · ')}
    vazio="Nenhuma peça cadastrada ainda. O controle de estoque (entradas e saídas) chega na Fase 5." /></Tela>;
}
