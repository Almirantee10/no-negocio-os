import React from 'react';
import { Redirect, Slot, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { SessaoProvider, useSessao } from '../src/lib/queries/sessao';
import { TelaCarregando } from '../src/components/Carregamento';
import { ShellDesktop } from '../src/components/ShellDesktop';
import { useLayout } from '../src/lib/useLayout';
import { useTheme } from '../src/lib/useTheme';
import { View, Platform } from 'react-native';
import { CronometroFlutuante } from '../src/components/CronometroFlutuante';
import { ModaisAssinatura } from '../src/components/AvisoAssinatura';

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000 } } });

// Fundo do tema em toda a janela (inclusive antes das telas carregarem e na rolagem elástica): evita texto claro sobre branco.
function FundoTema({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  React.useEffect(() => { if (Platform.OS === 'web') { document.body.style.backgroundColor = t.bg; document.documentElement.style.backgroundColor = t.bg; } }, [t.bg]);
  return <View style={{ flex: 1, backgroundColor: t.bg }}>{children}</View>;
}

function Guarda() {
  const { carregando, session, empresa } = useSessao(); const { desktop } = useLayout();
  const seg = useSegments() as string[];
  if (seg[0] === 'p' || seg[0] === 'a' || seg[0] === 's' || seg[0] === 'r') return <Slot />; // portal publico do cliente
  if (carregando) return <TelaCarregando />;
  const noAuth = seg[0] === '(auth)';
  if (!session) {
    if (seg[0] === 'bem-vindo') return <Slot />;
    const raiz = seg.length === 0 || (seg[0] === '(tabs)' && (seg.length === 1 || seg[1] === 'index'));
    if (raiz) return <Redirect href="/bem-vindo" />; // página inicial do site
    return noAuth && seg[1] !== 'onboarding' ? <Slot /> : <Redirect href="/(auth)/entrar" />;
  }
  if (seg[0] === 'bem-vindo') return <Redirect href="/(tabs)" />;
  if (!empresa) return seg[1] === 'onboarding' ? <Slot /> : <Redirect href="/(auth)/onboarding" />;
  if (session.user.user_metadata?.precisa_senha === true) return seg[0] === 'definir-senha' ? <Slot /> : <Redirect href="/definir-senha" />;
  if (noAuth) return <Redirect href="/(tabs)" />;
  if (seg[0] === 'admin') return <Slot />; // painel da plataforma: ambiente próprio, com menu próprio
  return <>{desktop ? <ShellDesktop><Slot /></ShellDesktop> : <Slot />}<CronometroFlutuante /><ModaisAssinatura /></>;
}

export default function Layout() {
  return (
    <QueryClientProvider client={qc}>
      <SessaoProvider>
        <StatusBar style="auto" />
        <FundoTema><Guarda /></FundoTema>
      </SessaoProvider>
    </QueryClientProvider>
  );
}
