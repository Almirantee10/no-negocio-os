import React from 'react';
import { Tela } from '../../src/components/ui';
import { AutoCrud } from '../../src/components/AutoCrud';
import type { CampoAuto } from '../../src/lib/auto';

const CAMPOS: CampoAuto[] = [
  { id: 'cliente_id', rotulo: 'Cliente responsável', tipo: 'cliente', obrigatorio: true },
  { id: 'placa', rotulo: 'Placa (pode ficar vazia)', tipo: 'placa' },
  { id: 'tipo_veiculo', rotulo: 'Tipo de veículo', tipo: 'opcoes', obrigatorio: true, opcoes: [{ id: 'automovel', rotulo: 'Automóvel' }, { id: 'utilitario', rotulo: 'Utilitário' }, { id: 'motocicleta', rotulo: 'Motocicleta' }, { id: 'comercial', rotulo: 'Veículo comercial' }, { id: 'outro', rotulo: 'Outro' }] },
  { id: 'marca', rotulo: 'Marca', tipo: 'texto', max: 60 }, { id: 'modelo', rotulo: 'Modelo', tipo: 'texto', max: 80 }, { id: 'versao', rotulo: 'Versão', tipo: 'texto', max: 80 },
  { id: 'ano_fabricacao', rotulo: 'Ano de fabricação', tipo: 'inteiro' }, { id: 'ano_modelo', rotulo: 'Ano do modelo', tipo: 'inteiro' }, { id: 'cor', rotulo: 'Cor', tipo: 'texto', max: 30 },
  { id: 'combustivel', rotulo: 'Combustível', tipo: 'opcoes', opcoes: [{ id: 'gasolina', rotulo: 'Gasolina' }, { id: 'etanol', rotulo: 'Etanol' }, { id: 'flex', rotulo: 'Flex' }, { id: 'diesel', rotulo: 'Diesel' }, { id: 'gnv', rotulo: 'GNV' }, { id: 'eletrico', rotulo: 'Elétrico' }, { id: 'hibrido', rotulo: 'Híbrido' }, { id: 'outro', rotulo: 'Outro' }] },
  { id: 'motorizacao', rotulo: 'Motorização', tipo: 'texto', max: 40 }, { id: 'chassi', rotulo: 'Chassi', tipo: 'texto', max: 25 },
  { id: 'km_atual', rotulo: 'Quilometragem atual (km)', tipo: 'inteiro' }, { id: 'observacoes', rotulo: 'Observações', tipo: 'multilinha', max: 2000 },
];
export default function Veiculos() {
  return <Tela><AutoCrud tabela="auto_veiculos" singular="veículo" select="*, auto_clientes(nome)" campos={CAMPOS}
    titulo={(r) => [r.placa || 'Sem placa', [r.marca, r.modelo].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}
    subtitulo={(r) => [r.auto_clientes?.nome, r.ano_modelo || r.ano_fabricacao, r.km_atual != null ? `${Number(r.km_atual).toLocaleString('pt-BR')} km` : null].filter(Boolean).join(' · ')}
    vazio="Nenhum veículo cadastrado ainda. Cadastre primeiro um cliente e depois toque em “Novo veículo”." /></Tela>;
}
