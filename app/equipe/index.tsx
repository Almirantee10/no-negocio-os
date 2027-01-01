import { CampoData } from '../../src/components/CampoData';
import { useNegocioMut } from '../../src/lib/queries/negocio';
import { supabase } from '../../src/lib/supabase';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { PERIODOS, intervalo } from '../../src/lib/periodos';
import { useEquipe, useAtividades, useEquipeMut, useProdutividade, useVagas, type Membro } from '../../src/lib/queries/equipe';
import { useSessao } from '../../src/lib/queries/sessao';
import { useTheme } from '../../src/lib/useTheme';
import { formatBRL } from '../../src/lib/money';
import { Seletor } from '../../src/components/Seletor';
import { useClientes } from '../../src/lib/queries/clientes';
import { useTiposECategorias } from '../../src/lib/queries/os';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { AbasContador, BotaoCartao, CartaoPadrao, Pilula, casa } from '../../src/components/ListaPadrao';
import { SeletorPerfil, SeletorPermissoes } from '../../src/components/SeletorPermissoes';
import { perfilPainel } from '../../src/lib/painelSegmento';
import { tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { perfilDe, validaCriacao, type Perfil } from '../../src/lib/perfis';

const ROTULO_PAPEL: Record<string, string> = { proprietario: 'Proprietário (administrador e técnico)', gestor: 'Administrador', tecnico: 'Técnico' };
const hhmm = (h: number) => `${String(h).replace('.', ',')} h`;

function CriarUsuario({ vagas, usados, limite, onFeito, onCancelar }: { vagas: number; usados: number; limite: number; onFeito: (m: string) => void; onCancelar: () => void }) {
  const { criarUsuario } = useEquipeMut(); const { papel, pode: podeG } = useSessao(); const dono = papel === 'proprietario' || podeG('equipe.gerenciar');
  const [f, setF] = useState({ nome: '', login: '', senha: '', confirma: '', email: '', telefone: '', whatsapp: '', cpf: '', cargo: '', especialidade: '' });
  const [perfil, setPerfil] = useState<Perfil>('tecnico'); const [extras, setExtras] = useState<Record<string, boolean>>({}); const [ativo, setAtivo] = useState(true); const [erro, setErro] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function criar() {
    setErro(null); const e = validaCriacao(f); if (e) return setErro(e);
    try {
      await criarUsuario.mutateAsync({ nome: f.nome.trim(), login: f.login.trim().toLowerCase(), senha: f.senha, email_contato: f.email.trim() || undefined, telefone: f.telefone, whatsapp: f.whatsapp, cpf: f.cpf, cargo: f.cargo, especialidade: f.especialidade, perfil, permissoes: extras, ativo });
      onFeito(`Usuário ${f.nome.trim()} criado. Ele entra com o login "${f.login.trim().toLowerCase()}" e a senha inicial definida e troca a senha no primeiro acesso.`);
    } catch (x: any) { setErro(x.message); }
  }
  return (
    <Cartao testID="form-usuario">
      <Titulo>Criar usuário</Titulo>
      <Texto muted>Plano · {usados} de {limite} usuário(s) utilizados. Qualquer perfil (administrador, técnico ou ambos) ocupa uma vaga. O usuário entra na hora, sem convite por e-mail.</Texto>
      <Campo rotulo="Nome completo *" value={f.nome} onChangeText={set('nome')} placeholder="Nome do colaborador" testID="usr-nome" />
      <Campo rotulo="Login *" value={f.login} onChangeText={(v) => set('login')(v.toLowerCase().replace(/\s/g, ''))} autoCapitalize="none" placeholder="Ex.: joao.silva" testID="usr-login" />
      <Campo rotulo="Senha inicial *" value={f.senha} onChangeText={set('senha')} secureTextEntry placeholder="Mínimo 8 caracteres, letras e números" testID="usr-senha" />
      <Campo rotulo="Confirmar senha *" value={f.confirma} onChangeText={set('confirma')} secureTextEntry placeholder="Repita a senha" testID="usr-confirma" />
      <Campo mascara="telefone" rotulo="WhatsApp" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" />
      <Campo mascara="telefone" rotulo="Telefone" value={f.telefone} onChangeText={set('telefone')} keyboardType="phone-pad" />
      <Campo rotulo="E-mail (opcional)" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" testID="usr-email" />
      <Campo mascara="cpfcnpj" rotulo="CPF (opcional; não aparece nos documentos)" value={f.cpf} onChangeText={set('cpf')} keyboardType="number-pad" />
      <Campo rotulo="Cargo" value={f.cargo} onChangeText={set('cargo')} />
      <Campo rotulo="Especialidade" value={f.especialidade} onChangeText={set('especialidade')} />
      {dono ? <SeletorPerfil valor={perfil} onChange={(p) => { setPerfil(p); setExtras({}); }} /> : <Texto muted>Perfil: Técnico.</Texto>}
      <SeletorPermissoes perfil={perfil} extras={extras} onChange={setExtras} ehDono={dono} />
      <View style={{ flexDirection: 'row', gap: 8 }}><Chip rotulo="Ativo" ativo={ativo} onPress={() => setAtivo(true)} /><Chip rotulo="Inativo" ativo={!ativo} onPress={() => setAtivo(false)} /></View>
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Criar usuário" onPress={criar} carregando={criarUsuario.isPending} testID="usr-criar" />
      <Botao titulo="Cancelar" variante="secundario" onPress={onCancelar} />
    </Cartao>
  );
}

function EditarMembro({ m, onFim }: { m: Membro; onFim: (msg?: string) => void }) {
  const { salvar, acaoUsuario } = useEquipeMut(); const dono = m.papel === 'proprietario'; const { papel: meuPapel, pode: podeG } = useSessao(); const euDono = meuPapel === 'proprietario' || podeG('equipe.gerenciar');
  const [perfil, setPerfil] = useState<Perfil>(perfilDe(m.papel, m.atende)); const [novaSenha, setNovaSenha] = useState(''); const [okSenha, setOkSenha] = useState<string | null>(null);
  const [f, setF] = useState({ nome: m.nome, telefone: m.telefone ?? '', whatsapp: m.whatsapp ?? '', cargo: m.cargo ?? '', especialidade: m.especialidade ?? '', admissao: m.admissao ?? '', cpf: m.cpf ?? '' });
  const [perm, setPerm] = useState<Record<string, boolean>>({ ...(m.permissoes_extra ?? {}) }); const [erro, setErro] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const { empresa } = useSessao(); const [custo, setCusto] = useState(''); const [comis, setComis] = useState(''); const [custoCarregado, setCustoCarregado] = useState(false);
  useEffect(() => { let vivo = true; supabase.from('membros').select('custo_hora,comissao_pct').eq('empresa_id', empresa!.id).eq('user_id', m.user_id).maybeSingle().then(({ data }) => { if (!vivo) return; setCusto(data?.custo_hora != null ? String(data.custo_hora).replace('.', ',') : ''); setComis(data?.comissao_pct != null ? String(data.comissao_pct).replace('.', ',') : ''); setCustoCarregado(true); }); return () => { vivo = false; }; }, [m.user_id]);
  async function gravar() {
    setErro(null); if (f.nome.trim().length < 2) return setErro('Informe o nome (mínimo 2 letras).');
    const num = (v: string) => (v.trim() ? Number(v.replace(',', '.')) : null); const ch = num(custo), cp = num(comis);
    if ((ch !== null && (!Number.isFinite(ch) || ch < 0)) || (cp !== null && (!Number.isFinite(cp) || cp < 0 || cp > 100))) return setErro('Custo por hora deve ser positivo e a comissão ficar entre 0 e 100%.');
    try { if (custoCarregado) { const { error } = await supabase.rpc('equipe_custos', { p_empresa: empresa!.id, p_user: m.user_id, p_custo_hora: ch, p_comissao: cp }); if (error) throw new Error('Não foi possível salvar custo e comissão.'); } await salvar.mutateAsync({ user: m.user_id, dados: { ...f, admissao: f.admissao || '', ...(dono ? {} : { perfil, permissoes: perm }) } }); onFim('Dados salvos.'); } catch (e: any) { setErro(e.message); }
  }
  return (
    <View style={{ gap: 8 }}>
      <Campo rotulo="Nome completo" value={f.nome} onChangeText={set('nome')} testID="edit-nome" />
      <Campo mascara="telefone" rotulo="WhatsApp" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" />
      <Campo mascara="telefone" rotulo="Telefone" value={f.telefone} onChangeText={set('telefone')} keyboardType="phone-pad" />
      <Campo rotulo="Cargo" value={f.cargo} onChangeText={set('cargo')} />
      <Campo rotulo="Especialidade" value={f.especialidade} onChangeText={set('especialidade')} />
      <CampoData rotulo="Data de admissão (AAAA-MM-DD)" value={f.admissao} onChangeText={set('admissao')} />
      {custoCarregado ? <>
        <Campo rotulo="Custo interno por hora (R$) — usado na rentabilidade" value={custo} onChangeText={setCusto} keyboardType="decimal-pad" testID="edit-custo-hora" />
        <Campo rotulo="Comissão sobre o faturamento (%)" value={comis} onChangeText={setComis} keyboardType="decimal-pad" testID="edit-comissao" />
      </> : <Texto muted>Carregando custo e comissão…</Texto>}
      {!dono ? <Campo mascara="cpfcnpj" rotulo="CPF (opcional; não aparece nos documentos)" value={f.cpf} onChangeText={set('cpf')} keyboardType="number-pad" /> : null}
      {!dono && euDono ? <SeletorPerfil valor={perfil} onChange={(p) => { setPerfil(p); setPerm({}); }} /> : null}
      {!dono && (euDono || m.papel === 'tecnico') ? <SeletorPermissoes perfil={perfil} extras={perm} onChange={setPerm} ehDono={euDono} /> : null}
      {!dono && (euDono || m.papel === 'tecnico') ? <View style={{ gap: 6 }}>
        <Texto style={{ fontWeight: '700' }}>Redefinir senha</Texto>
        <Texto muted>Defina uma nova senha provisória; no próximo acesso o usuário será obrigado a trocá-la. Senhas já cadastradas nunca ficam visíveis.</Texto>
        <Campo rotulo="Nova senha provisória" value={novaSenha} onChangeText={setNovaSenha} secureTextEntry testID="edit-nova-senha" />
        {okSenha ? <Sucesso mensagem={okSenha} /> : null}
        <Botao titulo="Redefinir senha" variante="secundario" style={{ minHeight: 44 }} testID="edit-redefinir"
          onPress={async () => { setErro(null); setOkSenha(null); try { await acaoUsuario.mutateAsync({ acao: 'senha', user_id: m.user_id, senha: novaSenha }); setNovaSenha(''); setOkSenha('Senha redefinida. O usuário trocará a senha no próximo acesso.'); } catch (e: any) { setErro(e.message); } }} carregando={acaoUsuario.isPending} />
      </View> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => onFim()} style={{ flex: 1, minHeight: 44 }} /><Botao titulo="Salvar" onPress={gravar} carregando={salvar.isPending} testID="edit-salvar" style={{ flex: 1, minHeight: 44 }} /></View>
    </View>
  );
}

function LimiteDesconto() {
  const { empresa } = useSessao(); const m = useNegocioMut(); const atual = (empresa as any)?.desconto_max_valor;
  const [v, setV] = useState(atual != null ? String(atual).replace('.', ',') : ''); const [ok, setOk] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  async function salvar() {
    setOk(null); setErro(null); const n = v.trim() ? Number(v.replace(',', '.')) : null;
    if (n !== null && (!Number.isFinite(n) || n < 0)) return setErro('Informe um valor válido.');
    try { await m.salvarEmpresa.mutateAsync({ desconto_max_valor: n }); setOk(n === null ? 'Sem limite de desconto.' : 'Limite salvo.'); } catch (e: any) { setErro(e.message); }
  }
  return <Cartao testID="limite-desconto"><Texto style={{ fontWeight: '700' }}>Limite de desconto da equipe</Texto>
    <Texto muted>Quem não é proprietário não consegue conceder desconto acima deste valor (R$). Em branco = sem limite. Para descontos maiores, peça a aprovação do proprietário.</Texto>
    <Campo rotulo="Limite por documento (R$)" value={v} onChangeText={setV} keyboardType="decimal-pad" testID="limite-valor" />
    {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
    <Botao titulo="Salvar limite" variante="secundario" onPress={salvar} carregando={m.salvarEmpresa.isPending} testID="limite-salvar" /></Cartao>;
}
export default function MinhaEquipe() {
  const router = useRouter(); const t = useTheme(); const { pode, empresa: empP } = useSessao(); const recP = perfilPainel(tiposDaEmpresa(empP)).rec; const eq = useEquipe(); const vg = useVagas(); const { acaoUsuario } = useEquipeMut();
  const [per, setPer] = useState('mes'); const { ini, fim } = intervalo(per); const [fCliente, setFCliente] = useState<string | null>(null); const [fTipo, setFTipo] = useState<string | null>(null); const [fTec, setFTec] = useState<string | null>(null);
  const prod = useProdutividade(ini, fim, true, fCliente, fTipo); const cls = useClientes(''); const tc = useTiposECategorias(); const ativ = useAtividades(fTec, true);
  const [conv, setConv] = useState(false); const [edit, setEdit] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const [abaEq, setAbaEq] = useState('todos'); const [buscaEq, setBuscaEq] = useState('');
  const membrosVis = (eq.data ?? []).filter((m) => (abaEq === 'todos' || (abaEq === 'ativos' ? m.ativo : !m.ativo)) && (!buscaEq.trim() || casa(buscaEq, [m.nome, m.login, m.cargo, m.email, m.especialidade])));
  if (!pode('equipe.gerenciar')) return <Tela><Cabecalho titulo="Minha equipe" /><Erro mensagem="Você não tem permissão para gerenciar a equipe." /></Tela>;
  const v = vg.data; const restantes = v?.restantes ?? 0;
  async function alternar(m: Membro) {
    setErro(null); setOk(null);
    try { await acaoUsuario.mutateAsync({ acao: 'ativo', user_id: m.user_id, ativo: !m.ativo }); setOk(m.ativo ? `${m.nome} desativado: o acesso foi bloqueado agora e o histórico foi preservado.` : `${m.nome} reativado.`); } catch (e: any) { setErro(e.message); }
  }
  return (
    <Tela>
      <Cabecalho titulo="Minha equipe" />
      <Cartao testID="vagas">
        <Texto style={{ fontWeight: '800' }}>{v ? `Plano ${v.plano}` : 'Plano'}</Texto>
        <Texto>Todos os usuários ativos ocupam vaga, qualquer que seja o perfil. Usuários desativados não ocupam vaga e mantêm o histórico.</Texto>
        <Texto testID="vagas-texto">{v ? `${v.usados} de ${v.limite} usuários utilizados · ${v.restantes} vaga${v.restantes === 1 ? '' : 's'} livre${v.restantes === 1 ? '' : 's'}` : 'Carregando vagas…'}</Texto>
        {v && restantes === 0 ? <Texto muted>Limite do plano atingido: para criar ou reativar outro usuário, desative um ou contrate o plano MASTER (até 4 usuários).</Texto> : null}
        {v && restantes === 0 && !/master/i.test(v.plano) ? <Botao titulo="Conhecer o plano MASTER" variante="secundario" onPress={() => router.push('/assinatura')} testID="equipe-ver-master" style={{ minHeight: 44 }} /> : null}
      </Cartao>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {restantes > 0 ? (conv ? <CriarUsuario vagas={restantes} usados={v?.usados ?? 0} limite={v?.limite ?? 0} onFeito={(m) => { setOk(m); setConv(false); }} onCancelar={() => setConv(false)} /> : <Botao titulo="+ Criar usuário" onPress={() => { setConv(true); setOk(null); }} testID="criar-usuario" />) : null}
      {!eq.isLoading && (eq.data ?? []).length > 1 ? <>
        <AbasContador abas={[{ id: 'todos', rotulo: 'Todos', n: (eq.data ?? []).length }, { id: 'ativos', rotulo: 'Ativos', n: (eq.data ?? []).filter((m) => m.ativo).length }, { id: 'inativos', rotulo: 'Inativos', n: (eq.data ?? []).filter((m) => !m.ativo).length }]} ativa={abaEq} onChange={setAbaEq} />
        <Campo rotulo="Buscar: nome, login, cargo ou e-mail" value={buscaEq} onChangeText={setBuscaEq} testID="equipe-busca" />
      </> : null}
      {eq.isLoading ? <EsqueletoCartoesOs quantidade={2} /> : eq.error && !eq.data ? <EstadoLista testID="equipe-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => eq.refetch()} /> :
        !membrosVis.length ? <EstadoLista testID="equipe-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou a aba selecionada." acao="Limpar filtros" onAcao={() => { setBuscaEq(''); setAbaEq('todos'); }} /> : membrosVis.map((m) => (
        <CartaoPadrao key={m.user_id} testID={`membro-${m.nome}`}
          topoEsq={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 13 }}>{String(m.nome ?? '?').trim().split(/\s+/).slice(0, 2).map((x: string) => x[0]!.toUpperCase()).join('')}</Text></View><Pilula rotulo={m.ativo ? 'Ativo' : 'Inativo'} cor={m.ativo ? '#15803D' : '#6B7280'} fundo={m.ativo ? '#16A34A1F' : '#6B72801F'} /></View>}
          titulo={`${m.nome}${m.eu ? ' (você)' : ''}`}
          campos={[{ rotulo: 'Função / perfil', valor: `${m.papel === 'gestor' && m.atende ? 'Administrador e técnico' : ROTULO_PAPEL[m.papel]}${m.cargo ? ` · ${m.cargo}` : ''}` }, { rotulo: 'Especialidade', valor: m.especialidade }, { rotulo: m.login ? 'Login' : 'E-mail', valor: m.login ?? m.email }, { rotulo: 'WhatsApp', valor: m.whatsapp }, { rotulo: 'Último acesso', valor: m.ultimo_acesso ? new Date(m.ultimo_acesso).toLocaleString('pt-BR') : 'ainda não entrou' }]}
          rodapeEsq={edit === m.user_id ? undefined : <BotaoCartao principal testID={`editar-${m.nome}`} rotulo="Editar" icone="create-outline" onPress={() => { setEdit(m.user_id); setOk(null); }} />}
          rodapeDir={edit !== m.user_id && m.papel !== 'proprietario' ? <BotaoCartao testID={`ativo-${m.nome}`} rotulo={m.ativo ? 'Desativar' : 'Reativar'} icone={m.ativo ? 'pause-circle-outline' : 'play-circle-outline'} onPress={() => alternar(m)} /> : undefined}>
          {edit === m.user_id ? <EditarMembro m={m} onFim={(msg) => { setEdit(null); if (msg) setOk(msg); }} /> : null}
        </CartaoPadrao>))}
      <LimiteDesconto />
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>Produtividade</Texto>
      <Texto muted>O administrador entra na comparação com os mesmos critérios dos demais.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.slice(0, 6).map((p) => <Chip key={p.id} rotulo={p.rotulo} ativo={per === p.id} onPress={() => setPer(p.id)} />)}</View>
      <Seletor rotulo="Filtrar por técnico" opcoes={(eq.data ?? []).map((m) => ({ id: m.user_id, rotulo: m.nome }))} valor={fTec} onChange={setFTec} placeholder="Todos" testID="filtro-tecnico" />
      <Seletor rotulo="Filtrar por cliente" opcoes={(cls.data ?? []).map((c: any) => ({ id: c.id, rotulo: c.nome }))} valor={fCliente} onChange={setFCliente} placeholder="Todos" testID="filtro-cliente" />
      <Seletor rotulo="Filtrar por tipo de atendimento" opcoes={(tc.data?.tipos ?? []).map((x) => ({ id: x.id, rotulo: x.nome }))} valor={fTipo} onChange={setFTipo} placeholder="Todos" testID="filtro-tipo" />
      {prod.isLoading ? <Carregando /> : prod.error ? <Erro mensagem="Não foi possível carregar a produtividade." onTentar={() => prod.refetch()} /> : (prod.data ?? []).filter((p) => !fTec || p.user_id === fTec).map((p) => (
        <Cartao key={p.user_id} testID={`prod-${p.nome}`}>
          <Text style={{ color: t.fg, fontWeight: '800' }}>{p.nome}{p.papel === 'proprietario' ? ' (administrador)' : ''}{p.ativo ? '' : ' · inativo'}</Text>
          <Texto>Atribuídas {p.atribuidas} · Finalizadas {p.finalizadas} · Pendentes {p.pendentes}</Texto>
          {recP.horas || recP.km ? <Texto muted>{[recP.horas ? `Horas ${hhmm(p.horas)}` : null, recP.km ? `Km ${String(p.km).replace('.', ',')}` : null, recP.horas ? `Tempo médio ${p.tempo_medio_min == null ? '—' : `${String(p.tempo_medio_min).replace('.', ',')} min`}` : null].filter(Boolean).join(' · ')}</Texto> : null}
          {p.faturamento != null ? <Texto muted>Faturamento {formatBRL(p.faturamento)} · Descontos {formatBRL(p.descontos ?? 0)}</Texto> : null}
        </Cartao>))}
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>Histórico de atividades</Texto>
      {ativ.isLoading ? <Carregando /> : (ativ.data ?? []).length === 0 ? <Texto muted>Nenhuma atividade registrada ainda.</Texto> : (ativ.data ?? []).map((a, i) => (
        <Texto key={i} muted>{new Date(a.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · {a.nome}: {a.descricao}</Texto>))}
    </Tela>
  );
}
