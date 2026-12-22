import React from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { PAPEIS, useAdminPerm } from '../../src/lib/queries/admin';
import { BotaoMini, Pagina, Painel, Par } from '../../src/components/admin/ui';

export default function Configuracoes() {
  const t = useTheme(); const p = useAdminPerm().data;
  return (
    <Pagina titulo="Configurações" sub="Seu perfil de administração e atalhos de configuração.">
      <Painel titulo="Meu perfil"><Par r="Nome" v={p?.nome} /><Par r="Perfil" v={p ? PAPEIS[p.papel] : ''} /><Par r="Permissões" v={p?.chaves.join(', ')} /></Painel>
      <Painel titulo="Onde configurar">
        <Text style={{ color: t.muted }}>Valores, teste grátis e tolerância ficam em Planos e preços. Chaves do Asaas (ASAAS_API_KEY, ASAAS_WEBHOOK_TOKEN) e e-mail (SMTP) são configuradas no painel do Supabase — nunca neste aplicativo.</Text>
        <BotaoMini titulo="Planos e preços" onPress={() => router.push('/admin/planos' as any)} /></Painel>
    </Pagina>
  );
}
