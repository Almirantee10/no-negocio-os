import React, { useState } from 'react';
import { Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { CadastroCrud } from '../../src/components/CadastroCrud';
import { CadastrosCabecalho, useCategoriaSel } from '../../src/components/CadastrosCabecalho';
import { Seletor } from '../../src/components/Seletor';

export default function MarcasModelos() {
  const { pode } = useSessao(); const { catId } = useCategoriaSel(); const marcas = useCadastro('marcas_equipamento'); const [marca, setMarca] = useState<string | null>(null);
  const daCat = (marcas.data ?? []).filter((m) => m.categoria_id === catId); const marcaOk = marca && daCat.some((m) => m.id === marca) ? marca : null;
  if (!pode('config.editar')) return <Tela><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  return <Tela><CadastrosCabecalho aba="marcas" />
    <Texto muted>Marcas e modelos são opcionais na O.S. e não se misturam com os tipos de equipamento.</Texto>
    <CadastroCrud tabela="marcas_equipamento" cor="#7C3AED" icone="pricetag-outline" singular="marca" titulo="Marcas" escopo={{ col: 'categoria_id', valor: catId }} />
    <Seletor rotulo="Marca (para cadastrar modelos)" titulo="Marca" opcoes={daCat.map((m) => ({ id: m.id, rotulo: m.nome }))} valor={marcaOk} onChange={setMarca} placeholder="Selecione a marca" testID="cad-marca" />
    {marcaOk ? <CadastroCrud key={marcaOk} tabela="modelos_equipamento" cor="#0284C7" icone="phone-portrait-outline" singular="modelo" titulo="Modelos" escopo={{ col: 'marca_id', valor: marcaOk }} /> : null}</Tela>;
}
