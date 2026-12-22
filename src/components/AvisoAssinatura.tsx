import React, { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';
import { useAssinaturaEstado } from '../lib/queries/assinatura';
import { aoBloquear } from '../lib/bloqueio';
import { avisoTeste, MSG_BLOQUEADO, mostrarTelaExpirada, somenteLeitura, textoExpirado } from '../lib/assinatura';

// Aviso discreto no topo das telas: dias restantes do teste ou "somente leitura". Sem janelas repetitivas.
export function BannerAssinatura() {
  const t = useTheme(); const { empresa } = useSessao(); const q = useAssinaturaEstado(); const rota = usePathname();
  if (!empresa || !q.data || rota.startsWith('/assinatura') || rota.startsWith('/admin')) return null;
  const teste = avisoTeste(q.data); const leitura = somenteLeitura(q.data);
  if (!teste && !leitura) return null;
  return (
    <View testID={leitura ? 'aviso-leitura' : 'aviso-teste'} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, ...({ gridColumn: '1 / -1' } as any) }}>
      <Text style={{ flex: 1, minWidth: 180, color: t.fg, fontSize: 13 }}>{leitura ? 'Conta em modo somente leitura: você pode consultar seus dados, mas não alterá-los.' : teste}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Assinar agora" testID="aviso-assinar" onPress={() => router.push('/assinatura')} style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 8, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 13 }}>Assinar agora</Text>
      </Pressable>
    </View>
  );
}

let jaMostrouExpirado = false;
function Janela({ titulo, corpo, preco, testID, onFechar, rotuloFechar }: { titulo: string; corpo: string; preco?: string; testID: string; onFechar: () => void; rotuloFechar: string }) {
  const t = useTheme();
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onFechar}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <View testID={testID} style={{ width: '100%', maxWidth: 440, backgroundColor: t.card, borderRadius: 16, borderWidth: 1, borderColor: t.border, padding: 20, gap: 12 }}>
          <Text style={{ color: t.fg, fontSize: 20, fontWeight: '800' }}>{titulo}</Text>
          <Text style={{ color: t.fg, fontSize: 15, lineHeight: 22 }}>{corpo}</Text>
          {preco ? <Text style={{ color: t.primary, fontSize: 18, fontWeight: '800' }}>{preco}</Text> : null}
          <Pressable accessibilityRole="button" accessibilityLabel="Assinar agora" testID="janela-assinar" onPress={() => { onFechar(); router.push('/assinatura'); }} style={{ minHeight: 48, borderRadius: 10, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: t.onPrimary, fontWeight: '800', fontSize: 16 }}>Assinar agora</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={rotuloFechar} testID="janela-fechar" onPress={onFechar} style={{ minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: t.fg, fontWeight: '700', fontSize: 15 }}>{rotuloFechar}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// Janela única ao entrar com a conta expirada + aviso quando uma operação é recusada pelo servidor.
export function ModaisAssinatura() {
  const { empresa } = useSessao(); const q = useAssinaturaEstado(); const rota = usePathname();
  const [expirado, setExpirado] = useState(false); const [bloqueado, setBloqueado] = useState(false);
  useEffect(() => { if (q.data && mostrarTelaExpirada(q.data) && !jaMostrouExpirado && !rota.startsWith('/assinatura')) { jaMostrouExpirado = true; setExpirado(true); } }, [q.data?.status, q.data?.acesso]);
  useEffect(() => aoBloquear(() => { void q.refetch(); setBloqueado(true); }), [q.refetch]);
  if (!empresa || !q.data) return null;
  const preco = `${Number(q.data.preco_final ?? q.data.plano?.preco_mensal ?? 0).toFixed(2).replace('.', ',')}`;
  if (bloqueado) return <Janela testID="janela-bloqueio" titulo="Ação indisponível" corpo={MSG_BLOQUEADO} onFechar={() => setBloqueado(false)} rotuloFechar="Fechar" />;
  if (expirado) { const x = textoExpirado(q.data); return <Janela testID="janela-expirada" titulo={x.titulo} corpo={x.corpo} preco={`R$ ${preco} por mês.`} onFechar={() => setExpirado(false)} rotuloFechar="Continuar visualizando meus dados" />; }
  return null;
}
