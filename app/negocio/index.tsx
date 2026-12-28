import React, { useEffect, useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { provisionarCatalogo } from '../../src/lib/queries/catalogoServicos';
import { supabase } from '../../src/lib/supabase';
import * as ImagePicker from 'expo-image-picker';
import { useSessao } from '../../src/lib/queries/sessao';
import { useDadosPagamento, useNegocioMut, useUrlArquivo, type DadosPagamento } from '../../src/lib/queries/negocio';
import { PALETA_MARCA, hexValido } from '../../src/lib/cores';
import { cnpjValido, cpfValido, soDigitos } from '../../src/lib/schemas/empresa';
import { useTheme } from '../../src/lib/useTheme';
import { SeletorTipoNegocio } from '../../src/components/SeletorTipoNegocio';
import { tiposDaEmpresa, validaTipos, type TipoNegocio } from '../../src/lib/tiposNegocio';
import { Botao, Cabecalho, Campo, Cartao, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];
const TIPOS = [{ id: 'pf', rotulo: 'Pessoa Física' }, { id: 'mei', rotulo: 'MEI' }, { id: 'pj', rotulo: 'Pessoa Jurídica' }];
// O que aparece nos documentos (cabeçalho e rodapé). Tudo visível por padrão.
const VISIVEL: [string, string][] = [['logo', 'Logotipo'], ['razao_social', 'Razão social'], ['cpf_cnpj', 'CPF/CNPJ e inscrição estadual'], ['endereco', 'Endereço'], ['telefone', 'Telefone/WhatsApp'], ['email', 'E-mail'], ['redes', 'Site e Instagram'], ['pagamento', 'Dados para pagamento'], ['qrcode', 'QR Code Pix'], ['info_adicional', 'Informações adicionais'], ['mensagem', 'Mensagem de agradecimento']];
const emailOk = (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);

function Dados() {
  const { empresa } = useSessao(); const e: any = empresa ?? {}; const m = useNegocioMut(); const end = e.endereco ?? {};
  const [f, setF] = useState({ nome: e.nome ?? '', razao_social: e.razao_social ?? '', nome_fantasia: e.nome_fantasia ?? '', tipo_cadastro: (e.tipo_cadastro ?? null) as string | null, doc: e.doc ?? '', inscricao_estadual: e.inscricao_estadual ?? '', telefone: e.telefone ?? '', whatsapp: e.whatsapp ?? '', email: e.email ?? '', site: e.site ?? '', instagram: e.instagram ?? '',
    cep: end.cep ?? '', logradouro: end.logradouro ?? '', numero: end.numero ?? '', complemento: end.complemento ?? '', bairro: end.bairro ?? '', cidade: end.cidade ?? '', uf: (end.uf ?? null) as string | null });
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function salvar() {
    setErro(null); setOk(null);
    if (!f.nome.trim()) return setErro('Informe o nome da empresa ou prestador.');
    const d = soDigitos(f.doc);
    if (d) { const valido = f.tipo_cadastro === 'pf' ? cpfValido(d) : f.tipo_cadastro ? cnpjValido(d) : cpfValido(d) || cnpjValido(d); if (!valido) return setErro(f.tipo_cadastro === 'pf' ? 'CPF inválido.' : f.tipo_cadastro ? 'CNPJ inválido.' : 'CPF ou CNPJ inválido.'); }
    if (f.email.trim() && !emailOk(f.email.trim())) return setErro('E-mail inválido.');
    if (soDigitos(f.telefone) && soDigitos(f.telefone).length < 10) return setErro('Telefone inválido (com DDD).');
    if (soDigitos(f.whatsapp) && soDigitos(f.whatsapp).length < 10) return setErro('WhatsApp inválido (com DDD).');
    if (soDigitos(f.cep) && soDigitos(f.cep).length !== 8) return setErro('CEP inválido (8 dígitos).');
    const t = (v: string) => (v.trim() ? v.trim() : null);
    try {
      await m.salvarEmpresa.mutateAsync({ nome: f.nome.trim(), razao_social: t(f.razao_social), nome_fantasia: t(f.nome_fantasia), tipo_cadastro: f.tipo_cadastro, doc: t(f.doc), doc_tipo: !d ? 'nenhum' : d.length === 11 ? 'cpf' : 'cnpj', inscricao_estadual: t(f.inscricao_estadual),
        telefone: t(f.telefone), whatsapp: t(soDigitos(f.whatsapp)), email: t(f.email), site: t(f.site), instagram: t(f.instagram),
        endereco: { ...end, cep: t(f.cep), logradouro: t(f.logradouro), numero: t(f.numero), complemento: t(f.complemento), bairro: t(f.bairro), cidade: t(f.cidade), uf: f.uf } });
      setOk('Dados salvos.');
    } catch (x: any) { setErro(x.message); }
  }
  return (
    <View style={{ gap: 8 }}>
      <Campo rotulo="Nome da empresa ou prestador *" value={f.nome} onChangeText={set('nome')} testID="neg-nome" />
      <Campo rotulo="Razão social" value={f.razao_social} onChangeText={set('razao_social')} testID="neg-razao" />
      <Campo rotulo="Nome fantasia" value={f.nome_fantasia} onChangeText={set('nome_fantasia')} />
      <Seletor rotulo="Tipo de cadastro" opcoes={TIPOS} valor={f.tipo_cadastro} onChange={(v) => setF((x) => ({ ...x, tipo_cadastro: v }))} testID="neg-tipo" />
      <Campo mascara="cpfcnpj" rotulo={f.tipo_cadastro === 'pf' ? 'CPF' : f.tipo_cadastro ? 'CNPJ' : 'CPF ou CNPJ'} value={f.doc} onChangeText={set('doc')} keyboardType="number-pad" testID="neg-doc" />
      {f.tipo_cadastro && f.tipo_cadastro !== 'pf' ? <Campo rotulo="Inscrição estadual" value={f.inscricao_estadual} onChangeText={set('inscricao_estadual')} /> : null}
      <Campo mascara="telefone" rotulo="Telefone" value={f.telefone} onChangeText={set('telefone')} keyboardType="phone-pad" />
      <Campo mascara="telefone" rotulo="WhatsApp" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" testID="neg-whats" />
      <Campo rotulo="E-mail" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" testID="neg-email" />
      <Campo rotulo="Site" value={f.site} onChangeText={set('site')} autoCapitalize="none" />
      <Campo rotulo="Instagram" value={f.instagram} onChangeText={set('instagram')} autoCapitalize="none" />
      <Texto style={{ fontWeight: '700' }}>Endereço</Texto>
      <Campo mascara="cep" rotulo="CEP" value={f.cep} onChangeText={set('cep')} keyboardType="number-pad" testID="neg-cep" />
      <Campo rotulo="Endereço (rua, avenida…)" value={f.logradouro} onChangeText={set('logradouro')} testID="neg-logradouro" />
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Campo rotulo="Número" value={f.numero} onChangeText={set('numero')} /></View><View style={{ flex: 2 }}><Campo rotulo="Complemento" value={f.complemento} onChangeText={set('complemento')} /></View></View>
      <Campo rotulo="Bairro" value={f.bairro} onChangeText={set('bairro')} />
      <Campo rotulo="Cidade" value={f.cidade} onChangeText={set('cidade')} testID="neg-cidade" />
      <Seletor rotulo="Estado" opcoes={UFS.map((u) => ({ id: u, rotulo: u }))} valor={f.uf} onChange={(v) => setF((x) => ({ ...x, uf: v }))} />
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Salvar dados" onPress={salvar} carregando={m.salvarEmpresa.isPending} testID="neg-salvar" />
    </View>
  );
}

function Segmento() {
  const { empresa } = useSessao(); const qc = useQueryClient(); const m = useNegocioMut(); const [sel, setSel] = useState<TipoNegocio[]>(tiposDaEmpresa(empresa));
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  async function salvar() { setErro(null); setOk(null); const e = validaTipos(sel); if (e) return setErro(e); try { await m.salvarEmpresa.mutateAsync({ tipos_negocio: sel }); const legado = sel.filter((x) => x !== 'urbano'); if (legado.length) await provisionarCatalogo(empresa!.id, legado); await qc.invalidateQueries(); setOk(`Segmento de atuação salvo. As O.S. já abertas mantêm o tipo em que foram criadas.${sel.includes('urbano') ? ' Para serviços urbanos, escolha suas categorias em Cadastros > Categoria principal.' : ''}`); } catch (x: any) { setErro(x.message); } }
  return (
    <View style={{ gap: 10 }}>
      <Texto muted>Escolha os tipos de atendimento que a sua empresa faz. Cada tipo tem os seus próprios campos e etapas.</Texto>
      <SeletorTipoNegocio valor={sel} onChange={setSel} />
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Salvar segmento" onPress={salvar} carregando={m.salvarEmpresa.isPending} testID="segmento-salvar" />
    </View>
  );
}

function Imagem({ path, tamanho, redondo }: { path: string | null | undefined; tamanho: number; redondo?: boolean }) {
  const t = useTheme(); const u = useUrlArquivo(path);
  return <View style={{ width: tamanho, height: tamanho, borderRadius: redondo ? tamanho / 2 : 12, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
    {u.data ? <Image source={{ uri: u.data }} style={{ width: tamanho, height: tamanho }} resizeMode="contain" /> : <Text style={{ color: t.muted, fontSize: 12 }}>sem imagem</Text>}</View>;
}

function Visual() {
  const { empresa, session } = useSessao(); const e: any = empresa ?? {}; const m = useNegocioMut(); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const [prim, setPrim] = useState<string>(e.cor_primaria ?? ''); const [sec, setSec] = useState<string>(e.cor_secundaria ?? ''); const [tema, setTema] = useState<string | null>(e.tema_preferido ?? null); const [nomeCom, setNomeCom] = useState<string>(e.nome_comercial ?? '');
  const eu = useEquipeEu(); const t = useTheme();
  async function escolher(quem: 'logo' | 'foto') {
    setErro(null); setOk(null);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [1, 1] }); // allowsEditing = recorte
    if (r.canceled || !r.assets[0]) return;
    try { await m[quem].mutateAsync({ uri: r.assets[0].uri, mime: r.assets[0].mimeType ?? undefined }); setOk(quem === 'logo' ? 'Logotipo atualizado.' : 'Foto atualizada.'); } catch (x: any) { setErro(x.message); }
  }
  async function remover(quem: 'logo' | 'foto') { setErro(null); setOk(null); try { await m[quem].mutateAsync(null); setOk(quem === 'logo' ? 'Logotipo removido.' : 'Foto removida.'); } catch (x: any) { setErro(x.message); } }
  async function salvar() {
    setErro(null); setOk(null);
    if (prim && !hexValido(prim)) return setErro('Cor principal inválida. Use o formato #RRGGBB.');
    if (sec && !hexValido(sec)) return setErro('Cor secundária inválida. Use o formato #RRGGBB.');
    try { await m.salvarEmpresa.mutateAsync({ cor_primaria: prim || null, cor_secundaria: sec || null, tema_preferido: tema, nome_comercial: nomeCom.trim() || null }); setOk('Identidade visual salva. Ela vale só para a sua empresa.'); } catch (x: any) { setErro(x.message); }
  }
  const Paleta = ({ valor, onChange, id }: { valor: string; onChange: (v: string) => void; id: string }) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {PALETA_MARCA.map((c) => <View key={c} accessibilityRole="button" accessibilityLabel={`${id} ${c}`} onTouchEnd={() => onChange(c)} {...(Platform.OS === 'web' ? ({ onClick: () => onChange(c) } as any) : {})} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c, borderWidth: valor.toUpperCase() === c ? 3 : 1, borderColor: valor.toUpperCase() === c ? t.fg : t.border }} />)}
    </View>);
  return (
    <View style={{ gap: 10 }}>
      <Texto style={{ fontWeight: '700' }}>Logotipo</Texto>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Imagem path={e.logo_path} tamanho={96} />
        <View style={{ flex: 1, gap: 8 }}>
          <Botao titulo={e.logo_path ? 'Substituir logotipo' : 'Carregar logotipo'} variante="secundario" onPress={() => escolher('logo')} carregando={m.logo.isPending} style={{ minHeight: 44 }} testID="logo-trocar" />
          {e.logo_path ? <Botao titulo="Remover logotipo" variante="secundario" onPress={() => remover('logo')} style={{ minHeight: 44 }} testID="logo-remover" /> : null}
        </View>
      </View>
      <Texto muted>PNG ou JPG até 5 MB. O recorte quadrado é oferecido ao escolher a imagem (celular).</Texto>
      <Texto style={{ fontWeight: '700' }}>Minha foto de perfil</Texto>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Imagem path={eu?.foto_path} tamanho={72} redondo />
        <View style={{ flex: 1, gap: 8 }}>
          <Botao titulo="Alterar foto" variante="secundario" onPress={() => escolher('foto')} carregando={m.foto.isPending} style={{ minHeight: 44 }} />
          {eu?.foto_path ? <Botao titulo="Remover foto" variante="secundario" onPress={() => remover('foto')} style={{ minHeight: 44 }} /> : null}
        </View>
      </View>
      <Campo rotulo="Nome comercial exibido no aplicativo e nos documentos" value={nomeCom} onChangeText={setNomeCom} testID="neg-nome-comercial" />
      <Texto style={{ fontWeight: '700' }}>Cor principal</Texto>
      <Paleta valor={prim} onChange={setPrim} id="Cor principal" />
      <Campo rotulo="Cor principal (#RRGGBB)" value={prim} onChangeText={setPrim} autoCapitalize="characters" testID="cor-principal" />
      <Texto style={{ fontWeight: '700' }}>Cor secundária</Texto>
      <Paleta valor={sec} onChange={setSec} id="Cor secundária" />
      <Campo rotulo="Cor secundária (#RRGGBB)" value={sec} onChangeText={setSec} autoCapitalize="characters" testID="cor-secundaria" />
      <Texto style={{ fontWeight: '700' }}>Tema</Texto>
      <View style={{ flexDirection: 'row', gap: 8 }}>{[[null, 'Automático'], ['claro', 'Claro'], ['escuro', 'Escuro']].map(([id, n]) => <Chip key={String(id)} rotulo={n as string} ativo={tema === id} onPress={() => setTema(id as string | null)} />)}</View>
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Salvar identidade visual" onPress={salvar} carregando={m.salvarEmpresa.isPending} testID="visual-salvar" />
      {void session}
    </View>
  );
}
function useEquipeEu() { const { session, empresa } = useSessao(); const q = useQuery({ queryKey: ['meu-membro', empresa?.id, session?.user.id], enabled: !!empresa && !!session, queryFn: async () => { const { data } = await supabase.from('membros').select('foto_path').eq('empresa_id', empresa!.id).eq('user_id', session!.user.id).maybeSingle(); return data as { foto_path: string | null } | null; } }); return q.data ?? undefined; }

const VAZIA: Partial<DadosPagamento> & { apelido: string } = { apelido: '', beneficiario: '', doc: '', banco: '', codigo_banco: '', agencia: '', conta: '', tipo_conta: null, pix_tipo: null, pix_chave: '', pix_qr: true, padrao: false };
function Pagamento() {
  const t = useTheme(); const lista = useDadosPagamento(); const m = useNegocioMut(); const [ed, setEd] = useState<(Partial<DadosPagamento> & { apelido: string }) | null>(null); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const set = (k: keyof DadosPagamento) => (v: any) => setEd((x) => (x ? { ...x, [k]: v } : x));
  async function salvar() {
    if (!ed) return; setErro(null); setOk(null);
    if (!ed.apelido.trim()) return setErro('Dê um nome para esta conta (ex.: Conta principal).');
    const d = soDigitos(ed.doc ?? ''); if (d && !(cpfValido(d) || cnpjValido(d))) return setErro('CPF/CNPJ do beneficiário inválido.');
    if (ed.pix_chave?.trim() && !ed.pix_tipo) return setErro('Informe o tipo da chave Pix.');
    if (ed.pix_tipo === 'email' && ed.pix_chave && !emailOk(ed.pix_chave.trim())) return setErro('Chave Pix (e-mail) inválida.');
    if ((ed.pix_tipo === 'cpf' && !cpfValido(ed.pix_chave ?? '')) || (ed.pix_tipo === 'cnpj' && !cnpjValido(ed.pix_chave ?? ''))) return setErro('Chave Pix inválida para o tipo escolhido.');
    const n = (v?: string | null) => (v && v.trim() ? v.trim() : null);
    try { await m.salvarConta.mutateAsync({ ...ed, apelido: ed.apelido.trim(), beneficiario: n(ed.beneficiario), doc: n(ed.doc), banco: n(ed.banco), codigo_banco: n(ed.codigo_banco), agencia: n(ed.agencia), conta: n(ed.conta), pix_chave: n(ed.pix_chave), padrao: ed.padrao || !(lista.data ?? []).length }); setEd(null); setOk('Conta salva.'); } catch (x: any) { setErro(x.message); }
  }
  return (
    <View style={{ gap: 10 }}>
      <Texto muted>Aparecem no rodapé das O.S., orçamentos e recibos. A conta padrão é usada quando você não escolher outra no documento. O QR Code Pix é gerado com a chave e o valor do documento — ele não confirma o pagamento sozinho: confira e registre o recebimento.</Texto>
      {(lista.data ?? []).map((c) => (
        <Cartao key={c.id} testID={`conta-pag-${c.apelido}`}>
          <Text style={{ color: t.fg, fontWeight: '800' }}>{c.apelido}{c.padrao ? ' · padrão' : ''}</Text>
          <Texto muted>{[c.beneficiario, c.banco && `${c.banco}${c.agencia ? ` ag. ${c.agencia}` : ''}${c.conta ? ` cc ${c.conta}` : ''}`, c.pix_chave && `Pix ${c.pix_chave}`].filter(Boolean).join(' · ') || 'Sem dados preenchidos'}</Texto>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao titulo="Editar" variante="secundario" onPress={() => { setEd(c); setErro(null); }} style={{ flex: 1, minHeight: 44 }} />
            {!c.padrao ? <Botao titulo="Tornar padrão" variante="secundario" onPress={() => m.salvarConta.mutate({ id: c.id, apelido: c.apelido, padrao: true })} style={{ flex: 1, minHeight: 44 }} /> : null}
            <Botao titulo="Remover" variante="secundario" onPress={async () => { setErro(null); try { await m.removerConta.mutateAsync(c.id); setOk('Conta removida. Documentos já concluídos mantêm os dados da época.'); } catch (x: any) { setErro(x.message); } }} style={{ flex: 1, minHeight: 44 }} testID={`rm-${c.apelido}`} />
          </View>
        </Cartao>))}
      {!(lista.data ?? []).length && !lista.isLoading ? <Texto muted>Nenhuma conta cadastrada.</Texto> : null}
      {ok ? <Sucesso mensagem={ok} /> : null}
      {ed ? <Cartao testID="form-conta-pag">
        <Campo rotulo="Nome da conta *" value={ed.apelido} onChangeText={set('apelido')} testID="cp-apelido" />
        <Campo rotulo="Nome do beneficiário" value={ed.beneficiario ?? ''} onChangeText={set('beneficiario')} testID="cp-benef" />
        <Campo mascara="cpfcnpj" rotulo="CPF ou CNPJ do beneficiário" value={ed.doc ?? ''} onChangeText={set('doc')} keyboardType="number-pad" />
        <Campo rotulo="Banco" value={ed.banco ?? ''} onChangeText={set('banco')} />
        <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Campo rotulo="Código do banco" value={ed.codigo_banco ?? ''} onChangeText={set('codigo_banco')} keyboardType="number-pad" /></View><View style={{ flex: 1 }}><Campo rotulo="Agência" value={ed.agencia ?? ''} onChangeText={set('agencia')} /></View></View>
        <Campo rotulo="Conta" value={ed.conta ?? ''} onChangeText={set('conta')} />
        <Seletor rotulo="Tipo de conta" opcoes={[{ id: 'corrente', rotulo: 'Corrente' }, { id: 'poupanca', rotulo: 'Poupança' }, { id: 'pagamento', rotulo: 'Conta de pagamento' }]} valor={ed.tipo_conta ?? null} onChange={set('tipo_conta')} />
        <Seletor rotulo="Tipo de chave Pix" opcoes={[{ id: 'cpf', rotulo: 'CPF' }, { id: 'cnpj', rotulo: 'CNPJ' }, { id: 'email', rotulo: 'E-mail' }, { id: 'telefone', rotulo: 'Telefone' }, { id: 'aleatoria', rotulo: 'Chave aleatória' }]} valor={ed.pix_tipo ?? null} onChange={set('pix_tipo')} testID="cp-pixtipo" />
        <Campo rotulo="Chave Pix" value={ed.pix_chave ?? ''} onChangeText={set('pix_chave')} autoCapitalize="none" testID="cp-pix" />
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Chip rotulo="Gerar QR Code Pix" ativo={ed.pix_qr !== false} onPress={() => set('pix_qr')(ed.pix_qr === false)} /><Chip rotulo="Conta padrão" ativo={!!ed.padrao} onPress={() => set('padrao')(!ed.padrao)} /></View>
        {erro ? <Erro mensagem={erro} /> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setEd(null)} style={{ flex: 1, minHeight: 44 }} /><Botao titulo="Salvar conta" onPress={salvar} carregando={m.salvarConta.isPending} testID="cp-salvar" style={{ flex: 1, minHeight: 44 }} /></View>
      </Cartao> : <Botao titulo="+ Nova conta para pagamento" onPress={() => { setEd({ ...VAZIA }); setErro(null); setOk(null); }} testID="cp-nova" />}
      {!ed && erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}

function Documentos() {
  const { empresa } = useSessao(); const e: any = empresa ?? {}; const m = useNegocioMut(); const [vis, setVis] = useState<Record<string, boolean>>(e.doc_mostrar ?? {});
  const [msg, setMsg] = useState<string>(e.mensagem_agradecimento ?? ''); const [cond, setCond] = useState<string>(e.condicoes_pagamento_padrao ?? ''); const [info, setInfo] = useState<string>(e.info_adicional ?? ''); const [ok, setOk] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  async function salvar() { setOk(null); setErro(null); try { await m.salvarEmpresa.mutateAsync({ doc_mostrar: vis, mensagem_agradecimento: msg.trim() || null, condicoes_pagamento_padrao: cond.trim() || null, info_adicional: info.trim() || null }); setOk('Documentos atualizados. Valem para os próximos documentos; os já concluídos mantêm os dados da época.'); } catch (x: any) { setErro(x.message); } }
  return (
    <View style={{ gap: 10 }}>
      <Texto muted>Escolha o que aparece em ordens de serviço, orçamentos e recibos. O CPF pessoal de técnicos nunca aparece; o documento usa os dados do prestador responsável pela cobrança.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{VISIVEL.map(([k, n]) => <Chip key={k} rotulo={n} ativo={vis[k] !== false} onPress={() => setVis((v) => ({ ...v, [k]: v[k] === false }))} />)}</View>
      <Campo rotulo="Mensagem de agradecimento" value={msg} onChangeText={setMsg} testID="doc-msg" />
      <Campo rotulo="Condições de pagamento padrão" value={cond} onChangeText={setCond} testID="doc-cond" />
      <Campo rotulo="Informações adicionais" value={info} onChangeText={setInfo} multiline testID="doc-info" />
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Salvar documentos" onPress={salvar} carregando={m.salvarEmpresa.isPending} testID="doc-salvar" />
    </View>
  );
}

export default function MeuNegocio() {
  const { pode } = useSessao(); const { aba: abaParam } = useLocalSearchParams<{ aba?: string }>(); type Aba = 'dados' | 'segmento' | 'visual' | 'pagamento' | 'documentos';
  const valida = (v?: string): Aba => (['dados', 'segmento', 'visual', 'pagamento', 'documentos'].includes(v ?? '') ? (v as Aba) : 'dados');
  const [aba, setAba] = useState<Aba>(valida(abaParam)); useEffect(() => { setAba(valida(abaParam)); }, [abaParam]);
  if (!pode('config.editar')) return <Tela><Cabecalho titulo="Meu negócio" /><Erro mensagem="Somente o proprietário pode alterar os dados do negócio." /></Tela>;
  return (
    <Tela>
      <Cabecalho titulo="Meu negócio" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {([['dados', 'Dados cadastrais'], ['segmento', 'Segmento de atuação'], ['visual', 'Identidade visual'], ['pagamento', 'Dados para pagamento'], ['documentos', 'Documentos']] as const).map(([id, n]) => <Chip key={id} rotulo={n} ativo={aba === id} onPress={() => { setAba(id); router.setParams({ aba: id === 'dados' ? undefined : id } as any); }} />)}
      </View>
      {aba === 'dados' ? <Dados /> : aba === 'segmento' ? <Segmento /> : aba === 'visual' ? <Visual /> : aba === 'pagamento' ? <Pagamento /> : <Documentos />}
      <Cartao><Texto style={{ fontWeight: '700' }}>Mais configurações</Texto>
        <Botao titulo="Atendimento: horas, km e cobrança" variante="secundario" onPress={() => router.push('/negocio/atendimento')} style={{ minHeight: 44 }} />
        <Botao titulo="Minha equipe" variante="secundario" onPress={() => router.push('/equipe')} style={{ minHeight: 44 }} /></Cartao>
    </Tela>
  );
}
