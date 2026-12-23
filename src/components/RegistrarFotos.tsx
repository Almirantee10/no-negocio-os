import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useFotosUso } from '../lib/queries/os';
import { useNomesEquipe } from '../lib/queries/equipe';
import { Folha } from './Apontar';
import { FotosFase } from './FotosFase';
import { Botao, Texto } from './ui';

type Midia = { id: string; path: string; fase: string; tipo: string; legenda: string | null; criado_em: string; criado_por?: string | null };
const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const VERDE = '#16A34A'; const AMARELO = '#F59E0B';

// Registro único de fotos da assistência interna: "antes" (recebimento) e "depois" (conclusão) usam as mesmas mídias da O.S.
export function RegistrarFotos({ osId, midias, editavel }: { osId: string; midias: Midia[]; editavel: boolean }) {
  const t = useTheme(); const nomeUsuario = useNomesEquipe(); const uso = useFotosUso(osId).data;
  const [aberto, setAberto] = useState(false); const [fase, setFase] = useState<'antes' | 'depois' | null>(null);
  const fotos = (f: string) => midias.filter((m) => m.fase === f && m.tipo === 'foto');
  const antes = fotos('antes'); const depois = fotos('depois');
  const ponto = (ok: boolean, id: string) => (<View testID={id} accessibilityLabel={ok ? 'registradas' : 'pendente'} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: ok ? VERDE : AMARELO, alignItems: 'center', justifyContent: 'center' }}>{ok ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}</View>);
  const linha = (f: 'antes' | 'depois', rotulo: string, l: Midia[]) => {
    const ult = l[l.length - 1]; const quem = ult?.criado_por ? nomeUsuario(ult.criado_por) : null;
    return (
      <Pressable key={f} testID={`fotos-opcao-${f}`} accessibilityRole="button" onPress={() => setFase(f)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 12 }}>
        <Ionicons name="camera-outline" size={24} color={t.fg} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{rotulo}</Text>
          <Text style={{ color: t.muted, fontSize: 13 }}>{l.length ? `${l.length} foto(s) · ${fmt(ult.criado_em)}${quem ? ` · ${quem}` : ''}` : 'Pendente: toque para registrar'}</Text>
        </View>
        {ponto(l.length > 0, `fotos-status-${f}`)}
        <Ionicons name="chevron-forward" size={20} color={t.muted} />
      </Pressable>);
  };
  const feitas = (antes.length ? 1 : 0) + (depois.length ? 1 : 0);
  return (
    <View testID="registrar-fotos">
      <Pressable testID="registrar-fotos-abrir" accessibilityRole="button" onPress={() => { setFase(null); setAberto(true); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, borderRadius: 14, borderWidth: 1, borderColor: t.border, padding: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.bg === '#FFFFFF' ? '#F3F4F6' : '#ffffff14', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="camera-outline" size={24} color={t.fg} /></View>
        <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Registrar fotos</Text><Text style={{ color: t.muted, fontSize: 13 }}>{feitas} de 2 registros concluídos</Text></View>
        <View style={{ flexDirection: 'row', gap: 6 }}>{ponto(antes.length > 0, 'resumo-antes')}{ponto(depois.length > 0, 'resumo-depois')}</View>
      </Pressable>
      {aberto ? <Folha titulo={fase ? (fase === 'antes' ? 'Fotos de antes' : 'Fotos de depois') : 'Registrar fotos'} onFechar={() => { if (fase) setFase(null); else setAberto(false); }} testID="folha-fotos">
        {uso ? <Texto muted testID="fotos-contador">Fotos desta O.S.: {uso.usadas} de {uso.limite}</Texto> : null}
        {fase ? <>
          <Texto muted>{fase === 'antes' ? 'Condições do equipamento no recebimento.' : 'Condições do equipamento após a execução do serviço.'} As fotos ficam salvas na O.S. assim que são adicionadas.</Texto>
          <FotosFase osId={osId} fase={fase} midias={midias} editavel={editavel} />
          <Botao titulo="Concluir" onPress={() => setFase(null)} testID="fotos-concluir" />
        </> : <>
          {linha('antes', 'Fotos de antes', antes)}
          {linha('depois', 'Fotos de depois', depois)}
          <Texto muted style={{ fontSize: 13 }}>A pendência das fotos de depois não impede de continuar a O.S.</Texto>
        </>}
      </Folha> : null}
    </View>
  );
}
