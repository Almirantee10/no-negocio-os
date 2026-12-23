import React from 'react';
import { Cabecalho, Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { CadastroCrud } from '../../src/components/CadastroCrud';
import { SUGESTOES_TIPOS } from '../../src/lib/cadastros';

export default function TiposEquipamento() {
  const { pode } = useSessao();
  if (!pode('config.editar')) return <Tela><Cabecalho titulo="Tipos de equipamento" /><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  return <Tela><Cabecalho titulo="Tipos de equipamento" />
    <Texto muted>Cadastre os equipamentos que a sua assistência atende. Só os ativos aparecem ao abrir uma O.S. Tipos já usados em O.S. não podem ser excluídos — desative-os.</Texto>
    <CadastroCrud tabela="tipos_equipamento" cor="#16A34A" icone="hardware-chip-outline" singular="tipo de equipamento" sugestoes={Object.values(SUGESTOES_TIPOS).flat()} /></Tela>;
}
