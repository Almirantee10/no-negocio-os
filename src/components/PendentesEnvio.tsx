import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { carregarFila, assinarFila, lerFila, descartar, tentarDeNovo, enviarMesmoAssim, processarFila } from '../lib/outbox';
import { executarItemFila } from '../lib/queries/os';

export function useFila() {
  const [, f] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => assinarFila(f), []);
  return lerFila();
}

/** Lista o que foi feito sem internet e ainda não foi enviado, com o estado de cada item. */
export function PendentesEnvio() {
  const fila = useFila(); const qc = useQueryClient();
  if (!fila.length) return null;
  const reenviar = async (id?: string) => { if (id) await tentarDeNovo(id); const n = await processarFila(executarItemFila); if (n) { void qc.invalidateQueries({ queryKey: ['os'] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); } };
  return (
    <View accessibilityRole="summary" testID="pendentes-envio" style={{ margin: 12, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#B45309', backgroundColor: '#FEF3C7' }}>
      <Text style={{ fontWeight: '700', color: '#78350F', marginBottom: 6 }}>{fila.length} alteração(ões) aguardando envio</Text>
      {fila.map((i) => (
        <View key={i.id} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#FCD34D' }}>
          <Text style={{ color: '#78350F' }}>{i.resumo}</Text>
          <Text style={{ color: i.estado === 'erro' ? '#B91C1C' : '#92400E', fontSize: 12 }}>{i.estado === 'conflito' ? `Conflito: ${i.erro ?? ''}` : i.estado === 'erro' ? `Não enviada: ${i.erro ?? 'erro'}` : 'Aguardando conexão'}</Text>
          {i.estado === 'conflito' ? <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
            <Pressable accessibilityRole="button" onPress={async () => { await enviarMesmoAssim(i.id); await reenviar(); }}><Text style={{ color: '#1D4ED8', fontWeight: '600' }}>Enviar a minha versão</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => void descartar(i.id)}><Text style={{ color: '#B91C1C', fontWeight: '600' }}>Descartar a minha</Text></Pressable>
          </View> : null}
          {i.estado === 'erro' ? <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
            <Pressable accessibilityRole="button" onPress={() => void reenviar(i.id)}><Text style={{ color: '#1D4ED8', fontWeight: '600' }}>Tentar de novo</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => void descartar(i.id)}><Text style={{ color: '#B91C1C', fontWeight: '600' }}>Descartar</Text></Pressable>
          </View> : null}
        </View>
      ))}
    </View>
  );
}

/** Dispara o envio da fila: ao abrir, quando a internet volta e a cada 30 s enquanto houver itens. */
export function useSincronizador(uid: string | undefined) {
  const qc = useQueryClient();
  React.useEffect(() => {
    if (!uid) return; let vivo = true;
    const rodar = async () => { if (!vivo) return; const n = await processarFila(executarItemFila); if (n && vivo) { void qc.invalidateQueries({ queryKey: ['os'] }); void qc.invalidateQueries({ queryKey: ['dashboard'] }); void qc.invalidateQueries({ queryKey: ['os-fotos-uso'] }); } };
    void carregarFila(uid).then(rodar);
    const t = setInterval(() => { if (lerFila().some((x) => x.estado === 'pendente')) void rodar(); }, 30_000);
    const on = () => void rodar(); if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('online', on);
    return () => { vivo = false; clearInterval(t); if (typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('online', on); };
  }, [uid, qc]);
}

/** Aviso curto, dentro da O.S., das fotos/arquivos dela que ainda não foram enviados. */
export function PendentesDaOs({ osId }: { osId: string }) {
  const fila = useFila().filter((x) => (x.tipo === 'os.midia' || x.tipo === 'os.assinatura') && x.osId === osId);
  if (!fila.length) return null;
  const erros = fila.filter((x) => x.estado === 'erro').length;
  return <Text testID="midias-pendentes" style={{ color: erros ? '#B91C1C' : '#92400E', fontSize: 13, marginVertical: 4 }}>{fila.length} arquivo(s)/assinatura(s) salvo(s) neste aparelho aguardando envio{erros ? ` (${erros} com problema: veja a aba de O.S.)` : ' — serão enviados quando a internet voltar'}.</Text>;
}
