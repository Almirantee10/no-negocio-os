import React from 'react';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Tela, Texto, Titulo } from '../../src/components/ui';
export default function Inicio() {
  const { empresa, sair } = useSessao();
  return <Tela><Titulo>Olá, {empresa?.responsavel}</Titulo><Texto muted>{empresa?.nome}</Texto><Botao titulo="Sair" variante="secundario" onPress={sair} /></Tela>;
}
