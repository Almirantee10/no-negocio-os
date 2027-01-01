import React, { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MSG_SENHAS_DIFERENTES, DICA_SENHA, erroSenhaSupabase, validarSenhaCompleta } from '../../src/lib/senha';
import { Captcha, useCaptcha } from '../../src/components/Captcha';
import { erroCaptcha } from '../../src/lib/captcha';
import { segmentoInicial } from '../../src/lib/solucoes';
import { rotuloTipo } from '../../src/lib/tiposNegocio';
import { supabase } from '../../src/lib/supabase';
import { useTheme } from '../../src/lib/useTheme';
import { mascaraTelefone } from '../../src/lib/mascaras';
import { MSG_CADASTRO_FECHADO, cadastroAberto } from '../../src/lib/lancamento';
import { BotaoGoogle } from '../../src/components/BotaoGoogle';
import { guardarAceiteLocal } from '../../src/lib/oauth';
import { AuthBotao, AuthCampo, AuthLink, AuthMsg, AuthTela } from '../../src/components/AuthUi';

// Cadastro do teste grátis (mesmo fluxo para o site e para o aplicativo). A empresa e o início dos 7 dias
// são criados no servidor depois da ativação da conta, na configuração inicial da empresa.
export default function Cadastro() {
  const t = useTheme(); const router = useRouter();
  const { segmento } = useLocalSearchParams<{ segmento?: string }>(); const seg = segmentoInicial(segmento);
  const cap = useCaptcha();
  const [nome, setNome] = useState(''); const [empresa, setEmpresa] = useState(''); const [email, setEmail] = useState(''); const [zap, setZap] = useState('');
  const [senha, setSenha] = useState(''); const [conf, setConf] = useState(''); const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState(false); const [carregando, setCarregando] = useState(false);
  async function criar() {
    if (carregando) return; setErro(null);
    if (!cadastroAberto()) return setErro(MSG_CADASTRO_FECHADO);
    if (nome.trim().length < 3) return setErro('Informe seu nome.');
    if (empresa.trim().length < 2) return setErro('Informe o nome da sua empresa.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErro('Informe um e-mail válido.');
    const wa = zap.replace(/\D/g, ''); if (wa.length < 10 || wa.length > 11) return setErro('Informe o WhatsApp com DDD.');
    const inv = await validarSenhaCompleta(senha); if (inv) return setErro(inv);
    if (senha !== conf) return setErro(MSG_SENHAS_DIFERENTES);
    if (!aceite) return setErro('Para continuar, leia e aceite os Termos de Uso e a Política de Privacidade.');
    setCarregando(true);
    const dados = { nome: nome.trim(), empresa_nome: empresa.trim(), whatsapp: mascaraTelefone(wa), aceite_termos_em: new Date().toISOString(), ...(seg ? { tipo_negocio_inicial: seg } : {}) };
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha, options: { data: dados, ...(cap.token ? { captchaToken: cap.token } : {}) } });
    setCarregando(false);
    const semToken = cap.ativo && !cap.token; if (cap.ativo) cap.reiniciar();
    const ec = erroCaptcha(error, semToken); if (ec) return setErro(ec);
    const jaExiste = 'Este e-mail já está cadastrado. Entre na sua conta ou use "Esqueci minha senha" para recuperar o acesso.';
    if (!error && data.user && (data.user.identities?.length ?? 1) === 0) return setErro(jaExiste);
    if (error && /already registered|already been registered|user_already_exists/i.test(error.message)) return setErro(jaExiste);
    if (error && (error.code === 'weak_password' || /password/i.test(error.message))) return setErro(erroSenhaSupabase(error));
    if (error) return setErro(!cadastroAberto() || /database error|P0001|a partir de 15/i.test(error.message) ? MSG_CADASTRO_FECHADO : error.message);
    if (!data.session) { setOk(true); return; } // confirmação de e-mail ativa no Supabase: o teste começa quando a conta é ativada
    // Entrou direto: já manda o link de confirmação (opcional, vale por 30 dias). Falha no envio não atrapalha o cadastro; o aviso no app permite reenviar.
    void supabase.functions.invoke('email-verificacao', { body: { acao: 'enviar' } }).catch(() => undefined);
  }
  return (
    <AuthTela titulo="Começar teste grátis" descricao="7 dias grátis. Sem cartão de crédito. Sem compromisso.">
      {seg ? <Text testID="segmento-escolhido" style={{ color: t.fg, fontWeight: '700', marginBottom: 12 }}>Solução escolhida: {rotuloTipo(seg)}. Você poderá mudar na próxima etapa.</Text> : null}
      <AuthCampo rotulo="Seu nome" value={nome} onChangeText={setNome} autoComplete="name" testID="nome" />
      <AuthCampo rotulo="Nome da empresa" value={empresa} onChangeText={setEmpresa} autoComplete="organization" testID="empresa" />
      <AuthCampo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" testID="email" />
      <AuthCampo rotulo="WhatsApp" value={zap} onChangeText={(v) => setZap(mascaraTelefone(v))} keyboardType="phone-pad" autoComplete="tel" placeholder="(00) 00000-0000" testID="whatsapp" />
      <Text style={{ color: t.muted, fontSize: 12, marginBottom: 8 }}>{DICA_SENHA}</Text>
      <AuthCampo rotulo="Senha" senha value={senha} onChangeText={setSenha} autoCapitalize="none" autoComplete="new-password" testID="senha" />
      <AuthCampo rotulo="Confirmar senha" senha value={conf} onChangeText={setConf} autoCapitalize="none" autoComplete="new-password" testID="conf" />
      {conf && senha !== conf ? <AuthMsg tipo="erro" texto={MSG_SENHAS_DIFERENTES} /> : null}
      <Pressable onPress={() => setAceite(!aceite)} accessibilityRole="checkbox" accessibilityState={{ checked: aceite }} testID="cad-aceite" style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 14, minHeight: 44 }}>
        <View style={{ width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: aceite ? t.primary : t.border, backgroundColor: aceite ? t.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>{aceite ? <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>✓</Text> : null}</View>
        <Text style={{ color: t.fg, fontSize: 13, lineHeight: 19, flex: 1 }}>Li e aceito os <Text style={{ color: t.primary, fontWeight: '700', textDecorationLine: 'underline' }} onPress={() => void Linking.openURL('https://nonegocioos.com.br/termos-de-uso')}>Termos de Uso</Text> e declaro estar ciente da <Text style={{ color: t.primary, fontWeight: '700', textDecorationLine: 'underline' }} onPress={() => void Linking.openURL('https://nonegocioos.com.br/politica-de-privacidade')}>Política de Privacidade</Text>.</Text>
      </Pressable>
      {cap.ativo ? <Captcha {...cap.props} tema={t.claro ? 'light' : 'dark'} /> : null}
      {erro ? <AuthMsg tipo="erro" texto={erro} /> : null}
      {ok ? <AuthMsg tipo="ok" texto="Enviamos um link de confirmação para o seu e-mail. Confirme para ativar sua conta: seus 7 dias grátis começam depois da ativação." /> : null}
      <AuthBotao titulo="Começar teste grátis" onPress={criar} carregando={carregando} testID="criar" />
      <Text style={{ color: t.muted, fontSize: 13, textAlign: 'center', marginVertical: 12 }}>ou</Text>
      <BotaoGoogle testID="cadastro-google" onErro={setErro} antes={() => { if (!cadastroAberto()) { setErro(MSG_CADASTRO_FECHADO); return false; } if (!aceite) { setErro('Para continuar, leia e aceite os Termos de Uso e a Política de Privacidade.'); return false; } guardarAceiteLocal(); return true; }} />
      <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center', marginTop: 10 }}>Sem cobrança automática ao fim do teste. Depois dos 7 dias, a conta fica somente para consulta até você escolher um plano.</Text>
      <View style={{ marginTop: 14 }}><AuthLink href="/(auth)/entrar" align="center">Já tenho conta · Entrar</AuthLink></View>
    </AuthTela>
  );
}
