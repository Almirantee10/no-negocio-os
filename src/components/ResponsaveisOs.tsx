import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { useNomesEquipe } from '../lib/queries/equipe';

const iniciais = (n?: string | null) => (n ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
const fmt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null);

// Quem abriu, quem é o responsável, quem participou e quem finalizou. Abrir a O.S. não é o mesmo que executá-la.
// Usa só o que já está registrado; sem registro, mostra "Não informado" (nada é atribuído por suposição).
export function ResponsaveisOs({ os, participantes, alteracoes }: { os: any; participantes: string[]; alteracoes: any[] }) {
  const t = useTheme(); const nome = useNomesEquipe();
  const transf = (alteracoes ?? []).filter((a) => a.campo === 'responsavel');
  const outros = participantes.filter((id) => id !== os.tecnico_id && id !== os.auxiliar_id);
  const Linha = ({ rotulo, id, quando, vazio, testID }: { rotulo: string; id?: string | null; quando?: string | null; vazio?: string; testID?: string }) => {
    const n = nome(id);
    return (
      <View testID={testID} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: id ? (t.claro ? '#E5EFE8' : '#1F3A2A') : t.border, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: t.fg, fontSize: 12, fontWeight: '700' }}>{id ? iniciais(n) : '–'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.muted, fontSize: 12 }}>{rotulo}</Text>
          <Text style={{ color: id ? t.fg : t.muted, fontSize: 15, fontWeight: id ? '600' : '400' }}>{id ? (n ?? 'Usuário removido') : (vazio ?? 'Não informado')}</Text>
        </View>
        {quando ? <Text style={{ color: t.muted, fontSize: 12 }}>{fmt(quando)}</Text> : null}
      </View>);
  };
  return (
    <View testID="responsaveis-os" style={{ gap: 2 }}>
      <Linha testID="resp-abertura" rotulo="Aberta por" id={os.criado_por} quando={os.criado_em} />
      <Linha testID="resp-responsavel" rotulo="Técnico responsável" id={os.tecnico_id} vazio="Sem responsável definido" />
      {os.auxiliar_id ? <Linha rotulo="Auxiliar" id={os.auxiliar_id} /> : null}
      {outros.length ? <View style={{ gap: 2 }}><Text style={{ color: t.muted, fontSize: 12, marginTop: 6 }}>Participaram (com horas registradas)</Text>{outros.map((id) => <Linha key={id} rotulo="" id={id} />)}</View> : null}
      {os.status === 'concluida' ? <Linha testID="resp-finalizacao" rotulo="Finalizada por" id={os.finalizado_por} quando={os.finalizado_em} /> : null}
      {transf.length ? <View style={{ gap: 4, marginTop: 8 }}>
        <Text style={{ color: t.muted, fontSize: 12 }}>Transferências de responsável</Text>
        {transf.map((a) => <Text key={a.id} style={{ color: t.fg, fontSize: 13 }}>{nome(a.antes) ?? 'Sem responsável'} → {nome(a.depois) ?? 'Sem responsável'} <Text style={{ color: t.muted }}>· {fmt(a.em)}{a.user_id ? ` · por ${nome(a.user_id) ?? 'usuário removido'}` : ''}</Text></Text>)}
      </View> : null}
    </View>
  );
}
