import React, { useState } from 'react';
import { MSG_SENHAS_DIFERENTES, DICA_SENHA, erroSenhaSupabase, validarSenha, validarSenhaCompleta } from '../../src/lib/senha';
import { View } from 'react-native';
import { Captcha, useCaptcha } from '../../src/components/Captcha';
import { erroCaptcha } from '../../src/lib/captcha';

import { Logo } from '../../src/components/Logo';
import { Link, useLocalSearchParams } from 'expo-router';
import { segmentoInicial } from '../../src/lib/solucoes';
import { rotuloTipo } from '../../src/lib/tiposNegocio';
import { supabase } from '../../src/lib/supabase';
import { MSG_CADASTRO_FECHADO, cadastroAberto } from '../../src/lib/lancamento';
import { Botao, Campo, Erro, Sucesso, Texto, Tela, Titulo } from '../../src/components/ui';

export default function Cadastro() {
  const { segmento } = useLocalSearchParams<{ segmento?: string }>(); const seg = segmentoInicial(segmento);
  const cap = useCaptcha();
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [conf, setConf] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState(false); const [carregando, setCarregando] = useState(false);
  async function criar() {
    setErro(null);
    if (!cadastroAberto()) return setErro(MSG_CADASTRO_FECHADO);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErro('Informe um e-mail válido.');
    const inv = await validarSenhaCompleta(senha); if (inv) return setErro(inv);
    if (senha !== conf) return setErro(MSG_SENHAS_DIFERENTES);
    setCarregando(true);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha, options: { ...(seg ? { data: { tipo_negocio_inicial: seg } } : {}), ...(cap.token ? { captchaToken: cap.token } : {}) } });
    setCarregando(false);
    const semToken = cap.ativo && !cap.token; if (cap.ativo) cap.reiniciar();
    const ec = erroCaptcha(error, semToken); if (ec) return setErro(ec);
    if (!error && data.user && (data.user.identities?.length ?? 1) === 0) return setErro('Este e-mail já está cadastrado. Entre na sua conta ou use "Esqueceu sua senha?" para recuperar o acesso.');
    if (error && /already registered|already been registered|user_already_exists/i.test(error.message)) return setErro('Este e-mail já está cadastrado. Entre na sua conta ou use "Esqueceu sua senha?" para recuperar o acesso.');
    if (error && (error.code === 'weak_password' || /password/i.test(error.message))) return setErro(erroSenhaSupabase(error));
    if (error) return setErro(!cadastroAberto() || /database error|P0001|a partir de 15/i.test(error.message) ? MSG_CADASTRO_FECHADO : error.message);
    if (!data.session) setOk(true); // confirmacao de e-mail ativa
  }
  return (
    <Tela>
      <View style={{ marginTop: 12, alignItems: 'center' }}><Logo variante="vertical" largura={200} /></View>
      <Titulo>Criar conta</Titulo>
      {cadastroAberto() ? <Texto muted>Crie sua conta para organizar seus atendimentos, orçamentos e recebimentos.</Texto> : <Texto testID="cadastro-fechado" style={{ fontWeight: '700' }}>{MSG_CADASTRO_FECHADO}</Texto>}
      {seg ? <Texto testID="segmento-escolhido" style={{ fontWeight: '700' }}>Solução escolhida: {rotuloTipo(seg)}. Você poderá mudar na próxima etapa.</Texto> : null}
      <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="email" />
      <Texto muted>{DICA_SENHA}</Texto>
      <Campo rotulo="Senha" value={senha} onChangeText={setSenha} secureTextEntry testID="senha" />
      <Campo rotulo="Confirmar senha" value={conf} onChangeText={setConf} secureTextEntry erro={conf && senha !== conf ? MSG_SENHAS_DIFERENTES : undefined} testID="conf" />
      {cap.ativo ? <Captcha {...cap.props} /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      {ok ? <Sucesso mensagem="Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre." /> : null}
      <Botao titulo="Criar conta" onPress={criar} carregando={carregando} desabilitado={!cadastroAberto()} />
      <Link href="/(auth)/entrar"><Texto>Já tenho conta. <Texto style={{ fontWeight: '700' }}>Entrar</Texto></Texto></Link>
    </Tela>
  );
}
