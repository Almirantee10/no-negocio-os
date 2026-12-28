import { MENU } from '../../lib/menuCores';
import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useTheme } from '../../lib/useTheme';
import { useLayout } from '../../lib/useLayout';
import { useSessao } from '../../lib/queries/sessao';
import { DesafioMfa, useNivelMfa, useRecarregarMfa } from './Mfa';
import { PAPEIS, pode, useAdminPerm } from '../../lib/queries/admin';
import { Carregando } from '../ui';

export const MENU_ADMIN: { id: string; rotulo: string; rota: string; icone: any; chave?: string }[] = [
  { id: 'visao', rotulo: 'Visão geral', rota: '/admin', icone: 'grid-outline', chave: 'empresas.ver' },
  { id: 'empresas', rotulo: 'Empresas cadastradas', rota: '/admin/empresas', icone: 'business-outline', chave: 'empresas.ver' },
  { id: 'mapa', rotulo: 'Mapa de clientes', rota: '/admin/mapa', icone: 'map-outline', chave: 'empresas.ver' },
  { id: 'usoos', rotulo: 'Uso das O.S.', rota: '/admin/uso-os', icone: 'document-text-outline', chave: 'empresas.ver' },
  { id: 'saudecli', rotulo: 'Saúde dos clientes', rota: '/admin/saude-clientes', icone: 'pulse-outline', chave: 'empresas.ver' },
  { id: 'implant', rotulo: 'Implantação', rota: '/admin/implantacao', icone: 'rocket-outline', chave: 'empresas.ver' },
  { id: 'usuarios', rotulo: 'Usuários', rota: '/admin/usuarios', icone: 'people-outline', chave: 'empresas.ver' },
  { id: 'atividades', rotulo: 'Monitoramento de atividades', rota: '/admin/atividades', icone: 'pulse', chave: 'historico.ver' },
  { id: 'funcs', rotulo: 'Funcionalidades', rota: '/admin/funcionalidades', icone: 'apps-outline', chave: 'empresas.ver' },
  { id: 'suporte', rotulo: 'Suporte', rota: '/admin/suporte', icone: 'help-buoy-outline', chave: 'empresas.ver' },
  { id: 'sistema', rotulo: 'Saúde do sistema', rota: '/admin/sistema', icone: 'server-outline', chave: 'empresas.ver' },
  { id: 'testes', rotulo: 'Clientes em teste', rota: '/admin/testes', icone: 'timer-outline', chave: 'empresas.ver' },
  { id: 'assinantes', rotulo: 'Assinantes ativos', rota: '/admin/assinaturas?preset=ativos', icone: 'card-outline', chave: 'empresas.ver' },
  { id: 'vencidas', rotulo: 'Assinaturas vencidas', rota: '/admin/assinaturas?preset=vencidas', icone: 'alert-circle-outline', chave: 'empresas.ver' },
  { id: 'cancelados', rotulo: 'Clientes cancelados', rota: '/admin/assinaturas?preset=canceladas', icone: 'close-circle-outline', chave: 'empresas.ver' },
  { id: 'contratacoes', rotulo: 'Contratações e pagamentos', rota: '/admin/contratacoes', icone: 'wallet-outline', chave: 'financeiro.ver' },
  { id: 'reembolsos', rotulo: 'Cancelamentos e reembolsos', rota: '/admin/reembolsos', icone: 'return-down-back-outline', chave: 'financeiro.ver' },
  { id: 'legal', rotulo: 'Documentos legais e privacidade', rota: '/admin/legal', icone: 'document-lock-outline', chave: 'empresas.ver' },
  { id: 'liberacoes', rotulo: 'Liberações e cortesias', rota: '/admin/liberacoes', icone: 'lock-open-outline', chave: 'empresas.ver' },
  { id: 'comercial', rotulo: 'Comercial', rota: '/admin/comercial', icone: 'trending-up-outline', chave: 'crm.gerenciar' },
  { id: 'alertas', rotulo: 'Alertas', rota: '/admin/alertas', icone: 'notifications-outline', chave: 'empresas.ver' },
  { id: 'financeiro', rotulo: 'Financeiro da plataforma', rota: '/admin/financeiro', icone: 'wallet-outline', chave: 'financeiro.ver' },
  { id: 'planos', rotulo: 'Planos e preços', rota: '/admin/planos', icone: 'pricetag-outline', chave: 'empresas.ver' },
  { id: 'comunicacao', rotulo: 'Comunicação', rota: '/admin/comunicacao', icone: 'chatbubble-outline', chave: 'comunicacao.enviar' },
  { id: 'relatorios', rotulo: 'Relatórios', rota: '/admin/relatorios', icone: 'document-text-outline', chave: 'relatorios.ver' },
  { id: 'administradores', rotulo: 'Administradores', rota: '/admin/administradores', icone: 'shield-checkmark-outline', chave: 'admins.gerenciar' },
  { id: 'historico', rotulo: 'Histórico de atividades', rota: '/admin/historico', icone: 'time-outline', chave: 'historico.ver' },
  { id: 'assistido', rotulo: 'Acesso assistido', rota: '/admin/acesso-assistido', icone: 'eye-outline', chave: 'suporte' },
  { id: 'mfa', rotulo: 'Segurança (2 etapas)', rota: '/admin/seguranca-mfa', icone: 'key-outline' },
  { id: 'config', rotulo: 'Configurações', rota: '/admin/configuracoes', icone: 'settings-outline', chave: 'empresas.ver' },
];
const FUNDO = MENU.fundo, FUNDO_SEL = MENU.sel, TEXTO = MENU.texto, SUAVE = MENU.suave, VERDE = MENU.verde;

// Ambiente separado da plataforma: menu próprio, sem nenhum item operacional das empresas clientes.
export function AdminShell({ children }: { children: React.ReactNode }) {
  const t = useTheme(); const L = useLayout(); const pathname = usePathname(); const { sair } = useSessao(); const perm = useAdminPerm();
  const [recolhido, setRecolhido] = useState<boolean>(() => { try { return (globalThis as any).localStorage?.getItem('admin_menu_recolhido') === '1'; } catch { return false; } });
  const [aberto, setAberto] = useState(false);
  const alterna = () => { const v = !recolhido; setRecolhido(v); try { (globalThis as any).localStorage?.setItem('admin_menu_recolhido', v ? '1' : '0'); } catch { /* sem armazenamento */ } };
  const mfa = useNivelMfa(); const recarregar = useRecarregarMfa();
  if (perm.isLoading || mfa.isLoading) return <Carregando />;
  if (mfa.data && mfa.data.proximo === 'aal2' && mfa.data.atual !== 'aal2' && mfa.data.fatores[0]) return <DesafioMfa fatorId={mfa.data.fatores[0].id} onOk={recarregar} />;
  if (!perm.data) return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
      <Ionicons name="lock-closed-outline" size={40} color={t.muted} />
      <Text accessibilityRole="header" style={{ color: t.fg, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>Acesso restrito</Text>
      <Text style={{ color: t.muted, textAlign: 'center', maxWidth: 380 }}>Esta área é exclusiva da administração da plataforma.</Text>
      <Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={{ minHeight: 48, paddingHorizontal: 20, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Voltar ao aplicativo</Text></Pressable>
    </View>);
  const itens = MENU_ADMIN.filter((i) => !i.chave || pode(perm.data, i.chave));
  const ativo = (rota: string) => { const [p, q] = rota.split('?'); const atualQ = typeof window !== 'undefined' ? window.location.search : ''; if (q) return pathname === p && atualQ.includes(q); return p === '/admin' ? pathname === '/admin' : pathname.startsWith(p) && !(p === '/admin/assinaturas'); };
  const largura = L.desktop ? (recolhido ? 72 : 264) : 280; const mostrarTexto = !L.desktop || !recolhido;
  const menu = (
    <View style={{ width: largura, backgroundColor: FUNDO, height: '100%' as any, paddingVertical: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 12, gap: 8 }}>
        {mostrarTexto ? <View style={{ flex: 1 }}><Text style={{ color: TEXTO, fontWeight: '900', fontSize: 16 }}>NO NEGÓCIO</Text><Text style={{ color: SUAVE, fontSize: 12 }}>Administração geral</Text></View> : null}
        {L.desktop ? <Pressable testID="admin-recolher" accessibilityRole="button" accessibilityLabel={recolhido ? 'Expandir menu' : 'Recolher menu'} onPress={alterna} style={{ minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={recolhido ? 'chevron-forward' : 'chevron-back'} size={20} color={TEXTO} /></Pressable>
          : <Pressable accessibilityLabel="Fechar menu" onPress={() => setAberto(false)} style={{ minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="close" size={22} color={TEXTO} /></Pressable>}
      </View>
      <View style={{ height: 1, backgroundColor: '#24382B', marginHorizontal: 12, marginBottom: 8 }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 8, gap: 2 }}>
        {itens.map((i) => { const sel = ativo(i.rota); return (
          <Pressable key={i.id} testID={`admin-menu-${i.id}`} accessibilityRole="link" accessibilityLabel={i.rotulo} onPress={() => { setAberto(false); router.push(i.rota as any); }} {...({ title: i.rotulo } as any)}
            style={({ hovered }: any) => ({ minHeight: 46, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: sel ? FUNDO_SEL : hovered ? '#162A1E' : 'transparent', justifyContent: mostrarTexto ? 'flex-start' : 'center' })}>
            <Ionicons name={i.icone} size={20} color={sel ? VERDE : SUAVE} />{mostrarTexto ? <Text numberOfLines={1} style={{ color: sel ? TEXTO : '#C5D4CA', fontWeight: sel ? '800' : '600', fontSize: 14, flex: 1 }}>{i.rotulo}</Text> : null}</Pressable>); })}
      </ScrollView>
      <View style={{ paddingHorizontal: 8, gap: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#24382B' }}>
        {mostrarTexto ? <Text style={{ color: SUAVE, fontSize: 12, paddingHorizontal: 12, paddingBottom: 4 }}>{PAPEIS[perm.data.papel]}</Text> : null}
        <Pressable testID="admin-sair-painel" accessibilityRole="link" accessibilityLabel="Voltar ao aplicativo" onPress={() => router.replace('/(tabs)')} style={{ minHeight: 44, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: mostrarTexto ? 'flex-start' : 'center' }}><Ionicons name="arrow-back-outline" size={20} color={SUAVE} />{mostrarTexto ? <Text style={{ color: '#C5D4CA', fontSize: 14 }}>Meu aplicativo</Text> : null}</Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Sair" onPress={() => { void sair(); }} style={{ minHeight: 44, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: mostrarTexto ? 'flex-start' : 'center' }}><Ionicons name="log-out-outline" size={20} color={SUAVE} />{mostrarTexto ? <Text style={{ color: '#C5D4CA', fontSize: 14 }}>Sair</Text> : null}</Pressable>
      </View>
    </View>);
  if (L.desktop) return <View testID="admin-shell" style={{ flex: 1, flexDirection: 'row', backgroundColor: t.bg }}>{menu}<View style={{ flex: 1, minWidth: 0 }}>{children}</View></View>;
  return (
    <View testID="admin-shell" style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ height: 54, backgroundColor: FUNDO, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 }}>
        <Pressable testID="admin-abrir-menu" accessibilityRole="button" accessibilityLabel="Abrir menu" onPress={() => setAberto(true)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="menu" size={26} color={TEXTO} /></Pressable>
        <Text style={{ color: TEXTO, fontWeight: '800', flex: 1 }}>Administração geral</Text>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
      {aberto ? <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', zIndex: 50 } as any}>{menu}<Pressable accessibilityLabel="Fechar menu" onPress={() => setAberto(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }} /></View> : null}
    </View>);
}
void Platform;
