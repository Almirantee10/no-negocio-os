import React from 'react';
import { Redirect, Slot, useSegments } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { SessaoProvider, useSessao } from '../src/lib/queries/sessao';
import { Carregando } from '../src/components/ui';
import { ShellDesktop } from '../src/components/ShellDesktop';
import { useLayout } from '../src/lib/useLayout';

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000 } } });

function Guarda() {
  const { carregando, session, empresa } = useSessao(); const { desktop } = useLayout();
  const seg = useSegments() as string[];
  if (seg[0] === 'p') return <Slot />; // portal publico do cliente
  if (carregando) return <Carregando />;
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
  return desktop ? <ShellDesktop><Slot /></ShellDesktop> : <Slot />;
}

export default function Layout() {
  return (
    <QueryClientProvider client={qc}>
      <SessaoProvider>
        <StatusBar style="auto" />
        <Guarda />
      </SessaoProvider>
    </QueryClientProvider>
  );
}
