import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';
import { dataPrazo, precisaAviso, prazoVencido, useEmailVerificacao, useEnviarConfirmacaoEmail } from '../lib/emailVerificacao';
import { Icone } from './Icone';

let dispensado = false; // o X esconde o aviso nesta visita; volta na próxima entrada até o e-mail ser confirmado
/** Sinal discreto no topo: o e-mail pode ser confirmado em até 30 dias após o cadastro. Não bloqueia nada. */
export function AvisoEmail() {
  const t = useTheme(); const { empresa } = useSessao() as any; const q = useEmailVerificacao(); const env = useEnviarConfirmacaoEmail();
  const [, forcar] = useState(0); const [msg, setMsg] = useState<string | null>(null);
  if (!empresa || !precisaAviso(q.data)) return null;
  const e = q.data!; const vencido = prazoVencido(e); if (dispensado && !vencido) return null;
  const fundo = vencido ? (t.claro ? '#FDECEC' : '#3A1D1D') : (t.claro ? '#FDF3E1' : '#3A2F1A'); const borda = vencido ? '#DC2626' : '#F5A623';
  const enviar = () => { setMsg(null); env.mutate(undefined, { onSuccess: (d) => setMsg(d?.ja ? 'E-mail já confirmado.' : `Enviamos o link para ${e.email ?? 'o seu e-mail'}. Confira também o spam.`), onError: (x: any) => setMsg(x.message) }); };
  return (
    <View testID="aviso-email" accessibilityRole="alert" style={{ borderRadius: 12, borderWidth: 1, borderColor: borda + '66', backgroundColor: fundo, paddingVertical: 10, paddingHorizontal: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Icone nome="EnvelopeSimple" tamanho={24} cor={borda} />
        <Text style={{ flex: 1, minWidth: 150, color: t.fg, fontSize: 14, fontWeight: '500' }}>{vencido ? `O prazo para confirmar seu e-mail terminou em ${dataPrazo(e.prazo_em)}.` : `Confirme seu e-mail até ${dataPrazo(e.prazo_em)}.`}</Text>
        <Pressable testID="aviso-email-confirmar" accessibilityRole="button" accessibilityLabel="Confirmar e-mail" onPress={enviar} disabled={env.isPending} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#F5A623', alignItems: 'center', justifyContent: 'center', opacity: env.isPending ? 0.6 : 1 }}>
          <Text style={{ color: '#3A2400', fontWeight: '800', fontSize: 14 }}>{env.isPending ? 'Enviando…' : 'Confirmar e-mail'}</Text>
        </Pressable>
        {!vencido ? <Pressable testID="aviso-email-fechar" accessibilityRole="button" accessibilityLabel="Dispensar aviso" hitSlop={10} onPress={() => { dispensado = true; forcar((x) => x + 1); }} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}><Icone nome="X" tamanho={20} cor={t.muted} /></Pressable> : null}
      </View>
      {msg ? <Text testID="aviso-email-msg" style={{ color: t.muted, fontSize: 13 }}>{msg}</Text> : null}
    </View>
  );
}
