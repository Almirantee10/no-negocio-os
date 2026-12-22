import React from 'react';
import { useEquipe } from '../lib/queries/equipe';
import { useSessao } from '../lib/queries/sessao';
import { Cartao, Texto } from './ui';

// Quem criou, atendeu, concedeu desconto e finalizou — visível a quem gerencia a equipe.
function Corpo({ os }: { os: any }) {
  const eq = useEquipe(); if (!eq.data) return null; const nome = (id?: string | null) => (id ? (eq.data ?? []).find((m) => m.user_id === id)?.nome ?? 'Usuário removido' : null);
  const linhas = [['Criada por', nome(os.criado_por)], ['Técnico responsável', nome(os.tecnico_id)], ['Desconto concedido por', Number(os.desconto) > 0 ? nome(os.desconto_por) : null], ['Finalizada por', nome(os.finalizado_por)]].filter(([, v]) => v);
  if (!linhas.length) return null;
  return <Cartao testID="registro-autoria"><Texto style={{ fontWeight: '700' }}>Registro de responsáveis</Texto>{linhas.map(([r, v]) => <Texto key={r as string} muted>{r}: {v}</Texto>)}</Cartao>;
}
export function RegistroAutoria({ os }: { os: any }) { const { pode } = useSessao(); return pode('equipe.gerenciar') ? <Corpo os={os} /> : null; }
