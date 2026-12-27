import React, { useState } from 'react';
import { View } from 'react-native';
import { Platform } from 'react-native';
import { supabase } from '../../src/lib/supabase';
import { Captcha, useCaptcha } from '../../src/components/Captcha';
import { erroCaptcha } from '../../src/lib/captcha';
import { AuthBotao, AuthCampo, AuthLink, AuthMsg, AuthTela } from '../../src/components/AuthUi';

// Recuperação de senha por e-mail (link enviado pelo Supabase Auth). Contas só com "login" (sem e-mail) pedem a troca ao gestor.
export default function Recuperar() {
  const cap = useCaptcha();
  const [email, setEmail] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState(false); const [carregando, setCarregando] = useState(false);
  async function enviar() {
    if (carregando) return; setErro(null); setOk(false);
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return setErro('Informe o e-mail da sua conta. Se você entra só com login, peça a nova senha a quem gerencia o negócio.');
    setCarregando(true);
    const redirectTo = Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/definir-senha` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(e, { redirectTo, captchaToken: cap.token ?? undefined });
    setCarregando(false);
    const semToken = cap.ativo && !cap.token; if (cap.ativo) cap.reiniciar();
    const ec = erroCaptcha(error, semToken); if (ec) return setErro(ec);
    if (error && /rate|seconds|many/i.test(error.message)) return setErro('Aguarde um minuto antes de pedir outro link.');
    setOk(true); // mesma resposta exista ou não a conta: não revela quem tem cadastro
  }
  return (
    <AuthTela titulo="Recuperar senha" descricao="Informe o e-mail da sua conta e enviaremos um link para você criar uma nova senha.">
      <AuthCampo rotulo="E-mail" placeholder="Digite seu e-mail…" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="go" onSubmitEditing={enviar} testID="email-recuperar" />
      {cap.ativo ? <Captcha {...cap.props} /> : null}
      {erro ? <AuthMsg tipo="erro" texto={erro} /> : null}
      {ok ? <AuthMsg tipo="ok" texto="Se este e-mail tiver cadastro, você receberá o link em instantes. Confira também a caixa de spam." /> : null}
      <AuthBotao titulo="Enviar link" onPress={enviar} carregando={carregando} testID="enviar-recuperacao" />
      <View style={{ marginTop: 18 }}><AuthLink href="/(auth)/entrar" align="center">Voltar para o login</AuthLink></View>
    </AuthTela>
  );
}
