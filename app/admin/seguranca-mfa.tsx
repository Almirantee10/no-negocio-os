import React, { useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { useTheme } from '../../src/lib/useTheme';
import { supabase } from '../../src/lib/supabase';
import { useNivelMfa, useRecarregarMfa } from '../../src/components/admin/Mfa';
import { BotaoMini, Caixa, Estado, Pagina, Painel, Retorno, Selo } from '../../src/components/admin/ui';

export default function SegurancaMfa() {
  const t = useTheme(); const q = useNivelMfa(); const recarregar = useRecarregarMfa(); const [msg, setMsg] = useState<any>(null);
  const [novo, setNovo] = useState<{ id: string; qr: string; segredo: string } | null>(null); const [cod, setCod] = useState('');
  const ativo = (q.data?.fatores ?? []).length > 0;
  async function iniciar() {
    setMsg(null); const r = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Admin ${new Date().toLocaleDateString('pt-BR')}` });
    if (r.error) return setMsg({ erro: 'Não foi possível iniciar o cadastro do segundo fator.' });
    setNovo({ id: r.data.id, qr: r.data.totp.qr_code, segredo: r.data.totp.secret });
  }
  async function confirmar() {
    if (!novo) return; setMsg(null);
    const c = await supabase.auth.mfa.challenge({ factorId: novo.id }); if (c.error) return setMsg({ erro: 'Falha ao gerar o desafio.' });
    const v = await supabase.auth.mfa.verify({ factorId: novo.id, challengeId: c.data.id, code: cod }); if (v.error) return setMsg({ erro: 'Código incorreto. Confira o aplicativo e tente de novo.' });
    await supabase.auth.refreshSession(); setNovo(null); setCod(''); setMsg({ ok: 'Verificação em duas etapas ativada. Nos próximos acessos o código será exigido.' }); recarregar();
  }
  async function remover(id: string) {
    setMsg(null); const r = await supabase.auth.mfa.unenroll({ factorId: id });
    if (r.error) return setMsg({ erro: 'Não foi possível remover. Confirme sua identidade com o código atual e tente de novo.' });
    await supabase.auth.refreshSession(); setMsg({ ok: 'Segundo fator removido.' }); recarregar();
  }
  return (
    <Pagina titulo="Segurança do administrador" sub="Verificação em duas etapas (aplicativo autenticador) para proteger a Central Administrativa">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <Retorno msg={msg} />
        <Painel titulo="Situação" direita={<Selo texto={ativo ? 'Ativada' : 'Desativada'} tom={ativo ? 'ok' : 'aviso'} />}>
          <Text style={{ color: t.muted }}>{ativo ? 'O código do aplicativo autenticador é exigido sempre que você abrir a Central Administrativa. O banco de dados também bloqueia as funções administrativas sem essa verificação.' : 'Recomendado: ative para que um e-mail e senha vazados não deem acesso à Central Administrativa.'}</Text>
          {!ativo && !novo ? <BotaoMini titulo="Ativar verificação em duas etapas" ativo icone="shield-checkmark-outline" onPress={iniciar} testID="mfa-ativar" /> : null}
        </Painel>
        {novo ? <Painel titulo="1. Escaneie o QR Code no aplicativo autenticador">
          <Text style={{ color: t.muted }}>Use Google Authenticator, Microsoft Authenticator, Authy ou similar. Se não conseguir escanear, digite a chave manualmente.</Text>
          {Platform.OS === 'web' ? <Image source={{ uri: novo.qr }} style={{ width: 200, height: 200, backgroundColor: '#fff' }} /> : null}
          <Text selectable style={{ color: t.fg, fontWeight: '700' }}>Chave: {novo.segredo}</Text>
          <Text style={{ color: t.fg, fontWeight: '700' }}>2. Digite o código de 6 dígitos para confirmar</Text>
          <View style={{ maxWidth: 220 }}><Caixa valor={cod} onChange={(v) => setCod(v.replace(/\D/g, '').slice(0, 6))} teclado="number-pad" testID="mfa-novo-codigo" /></View>
          <View style={{ flexDirection: 'row', gap: 8 }}><BotaoMini titulo="Confirmar" ativo onPress={confirmar} testID="mfa-confirmar" /><BotaoMini titulo="Cancelar" onPress={() => { void supabase.auth.mfa.unenroll({ factorId: novo.id }); setNovo(null); }} /></View>
        </Painel> : null}
        {ativo ? <Painel titulo="Dispositivos cadastrados">{(q.data?.fatores ?? []).map((f) => <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text style={{ color: t.fg, flex: 1 }}>{f.friendly_name ?? 'Aplicativo autenticador'}</Text><BotaoMini titulo="Remover" perigo onPress={() => remover(f.id)} /></View>)}</Painel> : null}
      </Estado>
    </Pagina>
  );
}
