import React from 'react';
import { router } from 'expo-router';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Cartao, Tela, Texto, Titulo } from '../../src/components/ui';
export default function Mais() {
  const { empresa, sair } = useSessao();
  return <Tela><Titulo>Mais</Titulo><Texto muted>{empresa?.nome}</Texto><Botao titulo="Sair" variante="secundario" onPress={sair} /></Tela>;
}
