import React, { useEffect, useRef, useState } from 'react';
import { Animated, Linking, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';
import { useEquipe, useNomesEquipe } from '../lib/queries/equipe';
import { ROTULO_STATUS, type StatusOs } from '../lib/os';
import { ROTULO_STATUS_FIN, statusFinDaConta } from '../lib/kanban';
import { corStatus } from '../lib/statusCor';
import { whatsappLink } from '../lib/schemas/cliente';
import { useMovimentoReduzido } from './Carregamento';
import { Botao, Texto } from './ui';

const fmt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

// Cabeçalho compacto: só número (no título da página), cliente e equipamento. O restante fica numa área recolhida por padrão.
export function CabecalhoOs({ os, conta, tipo, endereco }: { os: any; conta: any; tipo?: string | null; endereco?: string | null }) {
  const t = useTheme(); const { pode } = useSessao(); const reduzido = useMovimentoReduzido(); const eq = useEquipe(); const nomeTec = useNomesEquipe();
  const [aberto, setAberto] = useState(false); const op = useRef(new Animated.Value(0)).current; const c = corStatus(os.status);
  useEffect(() => { if (aberto) { op.setValue(reduzido ? 1 : 0); if (!reduzido) Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }).start(); } }, [aberto, reduzido, op]);
  const nome = (id?: string | null) => (id ? (eq.data ?? []).find((m: any) => m.user_id === id)?.nome ?? 'Usuário removido' : null);
  const equip = os.equipamentos ? [os.equipamentos.nome, os.equipamentos.marca, os.equipamentos.modelo].filter(Boolean).join(' ') : null;
  const resp = pode('equipe.gerenciar') ? [['Criada por', nome(os.criado_por)], ['Técnico responsável', nome(os.tecnico_id)], ['Desconto concedido por', Number(os.desconto) > 0 ? nome(os.desconto_por) : null], ['Finalizada por', nome(os.finalizado_por)]].filter(([, v]) => v) : [];
  return (
    <View testID="cabecalho-os" style={{ borderBottomWidth: 1, borderBottomColor: t.border, paddingBottom: 8, gap: 6 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: aberto }} accessibilityLabel="Mostrar ou ocultar informações da O.S." testID="os-expandir" onPress={() => setAberto(!aberto)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 20 }} numberOfLines={1}>{os.clientes.nome}</Text>
          {equip ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Ionicons name="hardware-chip-outline" size={14} color={t.muted} /><Text style={{ color: t.muted }} numberOfLines={1}>{equip}</Text></View> : null}
        </View>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.cor }} accessibilityLabel={ROTULO_STATUS[os.status as StatusOs]} />
        <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={22} color={t.muted} />
      </Pressable>
      {aberto ? (
        <Animated.View testID="os-detalhes" style={{ opacity: op, gap: 6 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <View style={{ backgroundColor: c.fundo, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: c.cor, fontWeight: '700' }}>{ROTULO_STATUS[os.status as StatusOs] ?? os.status}</Text></View>
            <Texto muted>Prioridade {os.prioridade}</Texto>
          </View>
          {pode('financeiro.ver') ? <Texto muted testID="status-financeiro">Situação financeira: {ROTULO_STATUS_FIN[statusFinDaConta(conta, os.status)] ?? '—'}</Texto> : null}
          {tipo ? <Texto>Tipo de atendimento: {tipo}</Texto> : null}
          {os.descricao ? <Texto>Solicitação: {os.descricao}</Texto> : null}
          {os.defeito ? <Texto muted>Defeito informado: {os.defeito}</Texto> : null}
          <Texto muted>Início: {fmt(os.iniciado_em)} · Fim: {fmt(os.finalizado_em)}</Texto>
          {!resp.length && nomeTec(os.tecnico_id) ? <Texto muted>Técnico responsável: {nomeTec(os.tecnico_id)}</Texto> : null}
          {endereco ? <Texto muted>Endereço: {endereco}</Texto> : null}
          {resp.length ? <View testID="registro-autoria">{resp.map(([r, v]) => <Texto key={r as string} muted>{r}: {v}</Texto>)}</View> : null}
          {os.clientes.whatsapp ? <Botao titulo="WhatsApp do cliente" variante="secundario" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp))} style={{ minHeight: 44 }} /> : null}
        </Animated.View>) : null}
    </View>
  );
}
