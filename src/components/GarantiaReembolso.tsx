import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Botao, Campo, Cartao, Erro, Sucesso, Texto, Titulo } from './ui';
import { useTheme } from '../lib/useTheme';
import { formatBRL } from '../lib/money';
import { MSG_REEMBOLSO, ROTULO_REEMBOLSO, dataBR, prazoRestante } from '../lib/garantia';
import { solicitarCancelamento, useGarantia, useReembolsos } from '../lib/queries/garantia';

// Garantia de 7 dias (cancelar + reembolso integral) e acompanhamento do pedido, que continua visível após o cancelamento.
export function GarantiaReembolso() {
  const t = useTheme(); const qc = useQueryClient(); const g = useGarantia(); const rs = useReembolsos();
  const [abrir, setAbrir] = useState(false); const [motivo, setMotivo] = useState(''); const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  async function confirmar() {
    setErro(null); setOcupado(true);
    try {
      const r = await solicitarCancelamento('reembolso', motivo.trim() || undefined);
      setAbrir(false); setOk(r.mensagem ?? `Recebemos seu pedido. Protocolo ${r.protocolo}. Sua assinatura foi cancelada e o reembolso integral está sendo processado.`);
      void qc.invalidateQueries({ queryKey: ['garantia'] }); void qc.invalidateQueries({ queryKey: ['reembolsos'] }); void qc.invalidateQueries({ queryKey: ['assinatura-estado'] });
    } catch (e: any) { setErro(e.message ?? 'Não foi possível concluir.'); } finally { setOcupado(false); }
  }
  const d = g.data; const ultimo = (rs.data ?? []).find((r) => r.tipo === 'reembolso_garantia');
  return (
    <>
      {ok ? <Sucesso mensagem={ok} /> : null}
      {d?.elegivel ? (
        <Cartao testID="garantia-card">
          <Titulo>Garantia de 7 dias</Titulo>
          <Texto style={{ color: t.primary, fontWeight: '700' }}>Você ainda está dentro do prazo de garantia.</Texto>
          <Texto muted>{prazoRestante(d.segundos_restantes ?? 0)}.</Texto>
          <Texto>Plano contratado: {String(d.plano ?? '').toUpperCase()}</Texto>
          <Texto>Valor pago: {formatBRL(Number(d.valor ?? 0))}</Texto>
          <Texto muted>Contratado em {dataBR(d.pago_em)} · acesso disponibilizado em {dataBR(d.acesso_em)}</Texto>
          <Texto muted>Valor a ser devolvido: {formatBRL(Number(d.valor ?? 0))} (100%, sem taxas)</Texto>
          {abrir ? (
            <View style={{ gap: 10 }} testID="garantia-confirmar">
              <Titulo>Deseja cancelar sua assinatura?</Titulo>
              <Texto>Você está dentro do prazo de garantia de sete dias e poderá receber o reembolso integral de <Texto style={{ fontWeight: '800' }}>{formatBRL(Number(d.valor ?? 0))}</Texto>.</Texto>
              <Campo rotulo="Motivo do cancelamento (opcional)" value={motivo} onChangeText={setMotivo} multiline testID="garantia-motivo" />
              {erro ? <Erro mensagem={erro} /> : null}
              <Botao titulo="Confirmar cancelamento e solicitar reembolso" variante="perigo" onPress={confirmar} carregando={ocupado} testID="garantia-confirmar-btn" />
              <Botao titulo="Voltar" variante="secundario" onPress={() => setAbrir(false)} />
            </View>
          ) : <Botao titulo="Cancelar assinatura e solicitar reembolso" variante="perigo" onPress={() => { setErro(null); setAbrir(true); }} testID="garantia-btn" />}
          <Botao titulo="Política de Cancelamento e Reembolso" variante="secundario" onPress={() => void Linking.openURL('https://nonegocioos.com.br/cancelamento-e-reembolso')} style={{ minHeight: 44 }} />
        </Cartao>
      ) : null}
      {ultimo ? (
        <Cartao testID="reembolso-acompanhar">
          <Titulo>Acompanhar reembolso</Titulo>
          <Texto style={{ fontWeight: '800' }}>{ROTULO_REEMBOLSO[ultimo.status] ?? ultimo.status}</Texto>
          <Texto muted>{MSG_REEMBOLSO[ultimo.status] ?? ''}</Texto>
          <Texto muted>Protocolo {ultimo.protocolo} · {formatBRL(Number(ultimo.valor ?? 0))} · solicitado em {dataBR(ultimo.solicitado_em)}</Texto>
          {ultimo.comprovante_url ? <Botao titulo="Comprovante" variante="secundario" onPress={() => void Linking.openURL(ultimo.comprovante_url!)} style={{ minHeight: 44 }} /> : null}
        </Cartao>
      ) : null}
    </>
  );
}
