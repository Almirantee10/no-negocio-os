import React from 'react';
import { Redirect, Slot, useSegments } from 'expo-router';
import { produtoDaEmpresa, redirecionarProduto, rotaDoProduto } from '../src/lib/produtos';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { SessaoProvider, useSessao } from '../src/lib/queries/sessao';
import { TelaCarregando } from '../src/components/Carregamento';
import { ShellDesktop } from '../src/components/ShellDesktop';
import { useLayout } from '../src/lib/useLayout';
import { useTheme } from '../src/lib/useTheme';
import { View, Text, Platform } from 'react-native';
import { useOnline } from '../src/lib/useOnline';
import { useSincronizador } from '../src/components/PendentesEnvio';
import { CronometroFlutuante } from '../src/components/CronometroFlutuante';
import { ModaisAssinatura } from '../src/components/AvisoAssinatura';

import { PreCargaOffline } from '../src/components/PreCargaOffline';
// mutations: networkMode 'always' — sem isso o TanStack PAUSA a gravação offline (botão girando para sempre) e a fila off-line nunca é usada.
const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000, gcTime: 24 * 3600 * 1000 }, mutations: { networkMode: 'always' } } });

// Fundo do tema em toda a janela (inclusive antes das telas carregarem e na rolagem elástica): evita texto claro sobre branco.
function FundoTema({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  React.useEffect(() => { if (Platform.OS === 'web') { document.body.style.backgroundColor = t.bg; document.documentElement.style.backgroundColor = t.bg; } }, [t.bg]);
  return <View style={{ flex: 1, backgroundColor: t.bg }}>{children}</View>;
}

// Faixa fina sempre visível: situação da internet (online / offline) e quem está logado. Offline aparece em destaque com o aviso completo.
function FaixaSemConexao() {
  const on = useOnline(); const { session } = useSessao();
  const m: any = session?.user.user_metadata; const usuario: string | null = session ? (m?.nome || m?.full_name || m?.name || session.user.email?.split('@')[0] || null) : null;
  if (!session && on) return null;
  return (
    <View testID="faixa-status" accessibilityRole={on ? undefined : 'alert'} style={{ backgroundColor: on ? '#14251C' : '#92400E', paddingVertical: 5, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: on ? '#22C55E' : '#FCD34D' }} />
      <Text testID="status-conexao" style={{ color: '#fff', fontSize: 12.5, fontWeight: '700' }}>{on ? 'Online' : 'Offline'}</Text>
      {on ? null : <Text style={{ color: '#fff', fontSize: 12.5, flex: 1, minWidth: 200 }}>Sem conexão. Você vê os dados salvos neste aparelho (podem estar desatualizados). Para criar ou alterar, aguarde a internet voltar.</Text>}
      {usuario ? <Text testID="status-usuario" numberOfLines={1} style={{ color: '#E7F0EA', fontSize: 12.5, marginLeft: 'auto' }}>Usuário: <Text style={{ fontWeight: '700' }}>{usuario}</Text></Text> : null}
    </View>
  );
}

function Guarda() {
  const { carregando, recuperando, session, empresa } = useSessao(); useSincronizador(session?.user.id); const { desktop } = useLayout();
  const seg = useSegments() as string[];
  if (seg[0] === 'p' || seg[0] === 'a' || seg[0] === 's' || seg[0] === 'r' || seg[0] === 'contratar' || seg[0] === 'contratacao' || seg[0] === 'confirmar-email') return <Slot />; // portal publico do cliente e contratacao (pagar primeiro)
  if (carregando) return <TelaCarregando />;
  const noAuth = seg[0] === '(auth)';
  if (!session) {
    if (seg[0] === 'bem-vindo' || seg[0] === 'suporte') return <Slot />;   // suporte público: quem ainda não ativou a conta também precisa de ajuda
    const raiz = seg.length === 0 || (seg[0] === '(tabs)' && (seg.length === 1 || seg[1] === 'index'));
    if (raiz) return <Redirect href="/bem-vindo" />; // página inicial do site
    return noAuth && seg[1] !== 'onboarding' ? <Slot /> : <Redirect href="/(auth)/entrar" />;
  }
  if (recuperando) return seg[0] === 'definir-senha' ? <Slot /> : <Redirect href="/definir-senha" />; // veio do link de recuperação de senha
  if (seg[0] === 'bem-vindo') return <Redirect href="/(tabs)" />;
  if (!empresa) return seg[1] === 'onboarding' ? <Slot /> : <Redirect href="/(auth)/onboarding" />;
  if (session.user.user_metadata?.precisa_senha === true) return seg[0] === 'definir-senha' ? <Slot /> : <Redirect href="/definir-senha" />;
  if ((empresa as any).cadastro_pendente === true) return seg[1] === 'onboarding' ? <Slot /> : <Redirect href="/(auth)/onboarding" />; // pagou e ativou: falta cadastrar a empresa
  if (noAuth) return <Redirect href={rotaDoProduto(produtoDaEmpresa(empresa as any)) as any} />;
  const desvio = redirecionarProduto(produtoDaEmpresa(empresa as any), seg[0]); if (desvio) return <Redirect href={desvio as any} />; // isolamento de produto na interface (o servidor também barra)
  if (seg[0] === 'auto') return <Slot />; // ambiente do Automotivo: menu próprio (app/auto/_layout.tsx)
  if (seg[0] === 'admin') return <Slot />; // painel da plataforma: ambiente próprio, com menu próprio
  return <>{desktop ? <ShellDesktop><Slot /></ShellDesktop> : <Slot />}<CronometroFlutuante /><ModaisAssinatura /><PreCargaOffline /></>;
}

export default function Layout() {
  return (
    <QueryClientProvider client={qc}>
      <SessaoProvider>
        <StatusBar style="auto" />
        <FundoTema><FaixaSemConexao /><Guarda /></FundoTema>
      </SessaoProvider>
    </QueryClientProvider>
  );
}
