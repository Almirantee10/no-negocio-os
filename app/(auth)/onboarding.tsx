import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { empresaSchema } from '../../src/lib/schemas/empresa';
import { SEGMENTOS, categoriasPorSegmento } from '../../src/lib/segmentos';
import { ContatosExtras } from '../../src/components/ContatosExtras';
import type { ContatoExtra } from '../../src/lib/schemas/contatos';
import { SeletorTipoNegocio } from '../../src/components/SeletorTipoNegocio';
import { segmentoInicial } from '../../src/lib/solucoes';
import { CATEGORIAS_PRINCIPAIS, exigeCategoriaPrincipal, sugerirCategoriasIniciais, validaCategoriasPrincipais, filtrarCategoriasPrincipais } from '../../src/lib/categoriasIniciais';
import { categoriasSugeridas } from '../../src/lib/sugestoes';
import { provisionarCatalogo } from '../../src/lib/queries/catalogoServicos';
import { validaTipos, type TipoNegocio } from '../../src/lib/tiposNegocio';
import { SeletorCategoriasUrbanas } from '../../src/components/SeletorCategoriasUrbanas';
import { montarSementeUrbano } from '../../src/lib/catalogoUrbano';
import { aceiteLocal, limparAceiteLocal } from '../../src/lib/oauth';
import { Botao, Campo, Chip, Erro, Texto, Tela, Titulo } from '../../src/components/ui';

export default function Onboarding() {
  const { recarregar, sair, session, empresa } = useSessao(); const pendente = (empresa as any)?.cadastro_pendente === true; const inicial = segmentoInicial(session?.user.user_metadata?.tipo_negocio_inicial) ?? (typeof window !== 'undefined' ? segmentoInicial((() => { try { return window.localStorage?.getItem('ctr_segmento'); } catch { return null; } })()) : null);
  const [f, setF] = useState<Record<string, string>>({ nome: '', responsavel: '', doc: '', whatsapp: '', email: '', segmento: '', qtd_funcionarios: '', chave_pix: '', garantia_padrao: '90 dias de garantia sobre o serviço executado, conforme o Código de Defesa do Consumidor.' });
  useEffect(() => { const m: any = session?.user.user_metadata; if (!pendente && m) setF((x) => ({ ...x, nome: x.nome || m.empresa_nome || '', responsavel: x.responsavel || m.nome || m.full_name || m.name || '', whatsapp: x.whatsapp || m.whatsapp || '', email: x.email || session?.user.email || '' })); }, [pendente, session?.user.id]);
  useEffect(() => { if (pendente && empresa) setF((x) => ({ ...x, responsavel: x.responsavel || empresa.responsavel || '', doc: x.doc || (empresa as any).doc || '', email: x.email || (empresa as any).email || session?.user.email || '' })); }, [pendente, empresa, session]);
  const [tipos, setTipos] = useState<TipoNegocio[]>(inicial ? [inicial] : []);
  const [princ, setPrinc] = useState<string[]>(() => sugerirCategoriasIniciais(inicial ? [inicial] : [])); const [erroPrinc, setErroPrinc] = useState<string | null>(null);
  useEffect(() => { if (tipos.includes('agro')) setPrinc((o) => (o.length ? o : ['Agrícola'])); }, [tipos]);
  const [fora, setFora] = useState<string[]>([]); // categorias sugeridas que o cliente desmarcou
  const [urb, setUrb] = useState<string[]>([]); const [erroUrb, setErroUrb] = useState<string | null>(null); const urbano = tipos.includes('urbano'); const tiposLegado = tipos.filter((x) => x !== 'urbano');
  const sugeridas = categoriasSugeridas(tiposLegado); const escolhidas = sugeridas.filter((c) => !fora.includes(c));
  const [contatos, setContatos] = useState<ContatoExtra[]>([]);
  const [erros, setErros] = useState<Record<string, string>>({}); const [erro, setErro] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  const set = (k: string) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  // Quem entrou pelo Google precisa aceitar os termos (quem veio pelo cadastro com senha ou pelo pagamento já aceitou).
  const [aceite, setAceite] = useState(false); const aceiteAnterior = (session?.user.user_metadata as any)?.aceite_termos_em ?? (typeof window !== 'undefined' ? aceiteLocal() : null); const pedeAceite = !pendente && !aceiteAnterior;

  async function salvar() {
    setErro(null);
    if (pedeAceite && !aceite) { setErro('Para continuar, leia e aceite os Termos de Uso e a Política de Privacidade.'); return; }
    const et = validaTipos(tipos); if (et) { setErro(et); return; }
    setErroPrinc(null); const ep = validaCategoriasPrincipais(tipos, princ); if (ep) { setErroPrinc(ep); setErro(ep); return; }
    setErroUrb(null); if (urbano && !urb.length) { setErroUrb('Escolha pelo menos uma categoria de serviço.'); setErro('Quais serviços sua empresa oferece? Escolha pelo menos uma categoria.'); return; }
    const r = empresaSchema.safeParse({ ...f, contatos });
    if (!r.success) { const e: Record<string, string> = {}; for (const i of r.error.issues) e[i.path.join('.')] = i.message; setErros(e); return; }
    setErros({}); setCarregando(true);
    if (!pendente) { void supabase.auth.updateUser({ data: { aceite_termos_em: (typeof window !== 'undefined' && aceiteLocal()) || new Date().toISOString() } }).then(() => limparAceiteLocal()); }
    const { data: id, error } = await supabase.rpc('criar_empresa', { p: r.data });
    if (error || !id) { setCarregando(false); const dup = (error as any)?.code === '23505' || /empresas_doc_uq|duplicate key/i.test(error?.message ?? ''); if (dup) setErros({ doc: 'CPF ou CNPJ já cadastrado em outra conta.' }); setErro(dup ? 'Este CPF ou CNPJ já está cadastrado em outra conta. Entre com a conta que já existe ou confira o número digitado.' : 'Não foi possível criar a empresa. Tente novamente.'); return; }
    await supabase.from('empresas').update({ tipos_negocio: tipos, categorias_principais_iniciais: exigeCategoriaPrincipal(tipos) ? filtrarCategoriasPrincipais(princ) : null }).eq('id', id as string);
    if (r.data.contatos.length) await supabase.from('empresas').update({ contatos: r.data.contatos }).eq('id', id as string);
    const cats = categoriasPorSegmento(r.data.segmento).map((nome) => ({ empresa_id: id as string, nome }));
    await supabase.from('categorias_servico').upsert(cats, { onConflict: 'empresa_id,nome', ignoreDuplicates: true });
    if (tiposLegado.length) { try { await provisionarCatalogo(id as string, tiposLegado, escolhidas); } catch { /* o dono ajusta depois em Cadastros */ } }
    // categorias do segmento urbano escolhidas pelo cliente: já nascem ativas, com cadastros e vínculos prontos
    if (urbano) { for (let k = 0; k < 2; k++) { const r = await supabase.rpc('cadastros_semear_urbano', { p_empresa: id as string, p_dados: montarSementeUrbano(), p_ativas: urb }); if (!r.error) break; } }
    await recarregar(); setCarregando(false);
  }
  return (
    <Tela>
      <Titulo>{pendente ? 'Bem-vindo ao NO NEGÓCIO O.S.!' : 'Vamos configurar sua empresa'}</Titulo>
      {pendente ? <Texto>Vamos configurar seu negócio para você começar a utilizar o sistema.</Texto> : null}
      <Texto muted>Leva 1 minuto. CNPJ é opcional: autônomos podem usar o CPF ou deixar em branco.</Texto>
      <Campo rotulo="Nome da empresa *" placeholder="Como sua empresa é conhecida" value={f.nome} onChangeText={set('nome')} erro={erros.nome} testID="nome" />
      <Campo rotulo="Nome do responsável *" value={f.responsavel} onChangeText={set('responsavel')} erro={erros.responsavel} testID="responsavel" />
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>Qual é o seu tipo de negócio?</Texto>
      <Texto muted>{inicial ? 'Já deixamos marcado o que você escolheu no site. Pode alterar ou somar outros tipos.' : 'Escolha um ou mais.'} Você também pode mudar depois em Meu negócio.</Texto>
      <SeletorTipoNegocio valor={tipos} onChange={setTipos} />
      {exigeCategoriaPrincipal(tipos) ? <>
        <Texto style={{ fontWeight: '800', fontSize: 18 }}>Qual é a sua categoria principal?</Texto>
        <Texto muted>Só as categorias escolhidas já ficam ativas no sistema. Pode ativar outras depois em Cadastros.</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} testID="categorias-principais">
          {CATEGORIAS_PRINCIPAIS.map((c) => <Chip key={c} testID={`principal-${c}`} rotulo={c} ativo={princ.includes(c)} onPress={() => { setErroPrinc(null); setPrinc((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c])); }} />)}
        </View>
        {erroPrinc ? <Erro mensagem={erroPrinc} /> : null}
      </> : null}
      {urbano ? <>
        <Texto style={{ fontWeight: '800', fontSize: 18 }}>Quais serviços sua empresa oferece?</Texto>
        <Texto muted>Escolha uma ou várias categorias. Já deixamos equipamentos, marcas, tipos de atendimento e serviços prontos para elas; você pode mudar depois em Cadastros.</Texto>
        <SeletorCategoriasUrbanas valor={urb} onChange={(v) => { setUrb(v); setErroUrb(null); }} />
        {erroUrb ? <Erro mensagem={erroUrb} /> : null}
      </> : null}
      {sugeridas.length ? <>
        <Texto style={{ fontWeight: '800', fontSize: 18 }}>Quais categorias representam sua atividade?</Texto>
        <Texto muted>Já deixamos tipos de atendimento, categorias e serviços sugeridos. Desmarque o que não faz parte do seu trabalho; tudo pode ser editado depois.</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} testID="categorias-sugeridas">
          {sugeridas.map((c) => <Chip key={c} rotulo={c} ativo={!fora.includes(c)} onPress={() => setFora((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]))} />)}
        </View>
      </> : null}
      <Texto>Ramo de atuação</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {SEGMENTOS.map((s) => <Chip key={s.id} rotulo={s.nome} ativo={f.segmento === s.id} onPress={() => set('segmento')(s.id)} />)}
      </View>
      <Campo mascara="cpfcnpj" rotulo="CPF ou CNPJ (opcional)" value={f.doc} onChangeText={set('doc')} erro={erros.doc} keyboardType="numbers-and-punctuation" />
      <Campo mascara="telefone" rotulo="WhatsApp" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" />
      <ContatosExtras valor={contatos} onChange={setContatos} erros={erros} />
      <Campo rotulo="E-mail comercial" value={f.email} onChangeText={set('email')} erro={erros.email} autoCapitalize="none" />
      <Campo rotulo="Quantidade de funcionários" value={f.qtd_funcionarios} onChangeText={set('qtd_funcionarios')} keyboardType="number-pad" />
      <Campo rotulo="Chave Pix (para sair nos orçamentos criados)" value={f.chave_pix} onChangeText={set('chave_pix')} autoCapitalize="none" />
      <Campo rotulo="Condições gerais de garantia" value={f.garantia_padrao} onChangeText={set('garantia_padrao')} multiline />
      {pedeAceite ? <Chip testID="onb-aceite" rotulo={aceite ? '✓ Li e aceito os Termos de Uso e a Política de Privacidade' : 'Aceitar os Termos de Uso e a Política de Privacidade'} ativo={aceite} onPress={() => setAceite(!aceite)} /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo={pendente ? 'CONCLUIR CADASTRO E COMEÇAR' : 'Concluir e começar'} onPress={salvar} carregando={carregando} />
      <Botao titulo="Sair" variante="secundario" onPress={sair} />
    </Tela>
  );
}
