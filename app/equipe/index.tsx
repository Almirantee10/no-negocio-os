import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { PERIODOS, intervalo } from '../../src/lib/periodos';
import { PERMISSOES_TECNICO, useEquipe, useEquipeMut, useProdutividade, useVagas, type Membro } from '../../src/lib/queries/equipe';
import { useSessao } from '../../src/lib/queries/sessao';
import { useTheme } from '../../src/lib/useTheme';
import { formatBRL } from '../../src/lib/money';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

const ROTULO_PAPEL: Record<string, string> = { proprietario: 'Administrador (também atende)', gestor: 'Gestor', tecnico: 'Técnico' };
const hhmm = (h: number) => `${String(h).replace('.', ',')} h`;

function Convite({ vagas, onFeito }: { vagas: number; onFeito: (m: string) => void }) {
  const { convidar } = useEquipeMut(); const [f, setF] = useState({ nome: '', email: '', telefone: '', whatsapp: '', cargo: '', especialidade: '', admissao: '' }); const [erro, setErro] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function enviar() {
    setErro(null);
    if (f.nome.trim().length < 2) return setErro('Informe o nome completo.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setErro('Informe um e-mail válido.');
    if (f.admissao && !/^\d{4}-\d{2}-\d{2}$/.test(f.admissao)) return setErro('Data de admissão no formato AAAA-MM-DD.');
    try { await convidar.mutateAsync({ ...f, email: f.email.trim(), admissao: f.admissao || undefined }); setF({ nome: '', email: '', telefone: '', whatsapp: '', cargo: '', especialidade: '', admissao: '' }); onFeito('Convite enviado. O técnico define a própria senha pelo e-mail recebido.'); } catch (e: any) { setErro(e.message); }
  }
  return (
    <Cartao testID="form-convite">
      <Texto style={{ fontWeight: '800' }}>Convidar técnico</Texto>
      <Texto muted>Ele recebe um e-mail e cria a própria senha. Você nunca compartilha a sua. Vagas livres: {vagas}.</Texto>
      <Campo rotulo="Nome completo *" value={f.nome} onChangeText={set('nome')} testID="conv-nome" />
      <Campo rotulo="E-mail *" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" testID="conv-email" />
      <Campo rotulo="WhatsApp" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" />
      <Campo rotulo="Telefone" value={f.telefone} onChangeText={set('telefone')} keyboardType="phone-pad" />
      <Campo rotulo="Cargo" value={f.cargo} onChangeText={set('cargo')} />
      <Campo rotulo="Especialidade" value={f.especialidade} onChangeText={set('especialidade')} />
      <Campo rotulo="Data de admissão (opcional, AAAA-MM-DD)" value={f.admissao} onChangeText={set('admissao')} />
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Enviar convite" onPress={enviar} carregando={convidar.isPending} testID="conv-enviar" />
    </Cartao>
  );
}

function EditarMembro({ m, onFim }: { m: Membro; onFim: (msg?: string) => void }) {
  const { salvar } = useEquipeMut(); const dono = m.papel === 'proprietario';
  const [f, setF] = useState({ nome: m.nome, telefone: m.telefone ?? '', whatsapp: m.whatsapp ?? '', cargo: m.cargo ?? '', especialidade: m.especialidade ?? '', admissao: m.admissao ?? '', cpf: m.cpf ?? '' });
  const [perm, setPerm] = useState<Record<string, boolean>>({ ...(m.permissoes_extra ?? {}) }); const [erro, setErro] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function gravar() {
    setErro(null); if (f.nome.trim().length < 2) return setErro('Informe o nome (mínimo 2 letras).');
    try { await salvar.mutateAsync({ user: m.user_id, dados: { ...f, admissao: f.admissao || '', ...(dono ? {} : { permissoes: perm }) } }); onFim('Dados salvos.'); } catch (e: any) { setErro(e.message); }
  }
  return (
    <View style={{ gap: 8 }}>
      <Campo rotulo="Nome completo" value={f.nome} onChangeText={set('nome')} testID="edit-nome" />
      <Campo rotulo="WhatsApp" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" />
      <Campo rotulo="Telefone" value={f.telefone} onChangeText={set('telefone')} keyboardType="phone-pad" />
      <Campo rotulo="Cargo" value={f.cargo} onChangeText={set('cargo')} />
      <Campo rotulo="Especialidade" value={f.especialidade} onChangeText={set('especialidade')} />
      <Campo rotulo="Data de admissão (AAAA-MM-DD)" value={f.admissao} onChangeText={set('admissao')} />
      {!dono ? <Campo rotulo="CPF (opcional; não aparece nos documentos)" value={f.cpf} onChangeText={set('cpf')} keyboardType="number-pad" /> : null}
      {!dono ? <View style={{ gap: 6 }}>
        <Texto style={{ fontWeight: '700' }}>Permissões extras</Texto>
        <Texto muted>Por padrão o técnico vê só as próprias O.S. e agenda. Libere o que for necessário:</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PERMISSOES_TECNICO.map(([k, n]) => <Chip key={k} rotulo={n} ativo={perm[k] === true} onPress={() => setPerm((p) => ({ ...p, [k]: !(p[k] === true) }))} />)}
        </View>
      </View> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => onFim()} style={{ flex: 1, minHeight: 44 }} /><Botao titulo="Salvar" onPress={gravar} carregando={salvar.isPending} testID="edit-salvar" style={{ flex: 1, minHeight: 44 }} /></View>
    </View>
  );
}

export default function MinhaEquipe() {
  const t = useTheme(); const { pode } = useSessao(); const eq = useEquipe(); const vg = useVagas(); const { salvar } = useEquipeMut();
  const [per, setPer] = useState('mes'); const { ini, fim } = intervalo(per); const prod = useProdutividade(ini, fim, true);
  const [conv, setConv] = useState(false); const [edit, setEdit] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  if (!pode('equipe.gerenciar')) return <Tela><Cabecalho titulo="Minha equipe" /><Erro mensagem="Você não tem permissão para gerenciar a equipe." /></Tela>;
  const v = vg.data; const restantes = v?.restantes ?? 0;
  async function alternar(m: Membro) {
    setErro(null); setOk(null);
    try { await salvar.mutateAsync({ user: m.user_id, dados: { ativo: !m.ativo } }); setOk(m.ativo ? `${m.nome} desativado. O histórico foi preservado.` : `${m.nome} reativado.`); } catch (e: any) { setErro(e.message); }
  }
  return (
    <Tela>
      <Cabecalho titulo="Minha equipe" />
      <Cartao testID="vagas">
        <Texto style={{ fontWeight: '800' }}>{v ? `Plano ${v.plano}` : 'Plano'}</Texto>
        <Texto>Você (administrador) também atende e não ocupa vaga.</Texto>
        <Texto testID="vagas-texto">{v ? `Técnicos adicionais: ${v.usados} de ${v.limite} · ${v.restantes} vaga${v.restantes === 1 ? '' : 's'} livre${v.restantes === 1 ? '' : 's'}` : 'Carregando vagas…'}</Texto>
        {v && restantes === 0 ? <Texto muted>Limite do plano atingido: para convidar outro técnico, desative um ou mude de plano.</Texto> : null}
      </Cartao>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {restantes > 0 ? (conv ? <Convite vagas={restantes} onFeito={(m) => { setOk(m); setConv(false); }} /> : <Botao titulo="+ Convidar técnico" onPress={() => setConv(true)} testID="convidar" />) : null}
      {eq.isLoading ? <Carregando /> : eq.error ? <Erro mensagem="Não foi possível carregar a equipe." onTentar={() => eq.refetch()} /> : (eq.data ?? []).map((m) => (
        <Cartao key={m.user_id} testID={`membro-${m.nome}`}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{m.nome}{m.eu ? ' (você)' : ''}</Text>
          <Texto muted>{ROTULO_PAPEL[m.papel]}{m.cargo ? ` · ${m.cargo}` : ''}{m.especialidade ? ` · ${m.especialidade}` : ''} · {m.ativo ? 'Ativo' : 'Inativo'}</Texto>
          {m.email ? <Texto muted>{m.email}{m.whatsapp ? ` · ${m.whatsapp}` : ''}</Texto> : null}
          {edit === m.user_id ? <EditarMembro m={m} onFim={(msg) => { setEdit(null); if (msg) setOk(msg); }} /> : <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao titulo="Editar" variante="secundario" onPress={() => { setEdit(m.user_id); setOk(null); }} style={{ flex: 1, minHeight: 44 }} testID={`editar-${m.nome}`} />
            {m.papel !== 'proprietario' ? <Botao titulo={m.ativo ? 'Desativar' : 'Reativar'} variante="secundario" onPress={() => alternar(m)} style={{ flex: 1, minHeight: 44 }} testID={`ativo-${m.nome}`} /> : null}
          </View>}
        </Cartao>))}
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>Produtividade</Texto>
      <Texto muted>O administrador entra na comparação com os mesmos critérios dos demais.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.slice(0, 6).map((p) => <Chip key={p.id} rotulo={p.rotulo} ativo={per === p.id} onPress={() => setPer(p.id)} />)}</View>
      {prod.isLoading ? <Carregando /> : prod.error ? <Erro mensagem="Não foi possível carregar a produtividade." onTentar={() => prod.refetch()} /> : (prod.data ?? []).map((p) => (
        <Cartao key={p.user_id} testID={`prod-${p.nome}`}>
          <Text style={{ color: t.fg, fontWeight: '800' }}>{p.nome}{p.papel === 'proprietario' ? ' (administrador)' : ''}{p.ativo ? '' : ' · inativo'}</Text>
          <Texto>Atribuídas {p.atribuidas} · Finalizadas {p.finalizadas} · Pendentes {p.pendentes}</Texto>
          <Texto muted>Horas {hhmm(p.horas)} · Km {String(p.km).replace('.', ',')} · Tempo médio {p.tempo_medio_min == null ? '—' : `${String(p.tempo_medio_min).replace('.', ',')} min`}</Texto>
          {p.faturamento != null ? <Texto muted>Faturamento {formatBRL(p.faturamento)} · Descontos {formatBRL(p.descontos ?? 0)}</Texto> : null}
        </Cartao>))}
    </Tela>
  );
}
