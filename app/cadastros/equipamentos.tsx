import React from 'react';
import { Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { CadastroCrud } from '../../src/components/CadastroCrud';
import { CadastrosCabecalho, useCategoriaSel } from '../../src/components/CadastrosCabecalho';

export default function TiposEquipamento() {
  const { pode } = useSessao(); const { catId } = useCategoriaSel();
  if (!pode('config.editar')) return <Tela><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  return <Tela><CadastrosCabecalho aba="equipamentos" />
    <Texto muted>Tipos de equipamento da categoria. Só os ativos aparecem ao abrir uma O.S., na ordem definida aqui. Tipos já usados em O.S. não podem ser excluídos: desative-os.</Texto>
    <CadastroCrud tabela="tipos_equipamento" cor="#16A34A" icone="hardware-chip-outline" singular="tipo de equipamento" escopo={{ col: 'categoria_id', valor: catId }} /></Tela>;
}
