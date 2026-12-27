import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../src/lib/useTheme';
import { useAdminAcao, useAdminRpc, useAdminPerm, pode } from '../../src/lib/queries/admin';
import { BotaoMini, Estado, GradeAuto, Kpi, Pagina, Painel, Retorno, Selo, fDataHora } from '../../src/components/admin/ui';

const ROT: Record<string, string> = { novo: 'Novos', em_andamento: 'Em atendimento', resolvido: 'Resolvidos' };
// Caixa de entrada: e-mails que os clientes enviam para o endereço de suporte da plataforma.
export default function Emails() {
  const t = useTheme(); const perm = useAdminPerm();
  const q = useAdminRpc<any[]>('emails', 'admin_emails', {}, pode(perm.data, 'empresas.ver')); const mut = useAdminAcao<{ p_id: string; p_status: string }>('admin_email_status');
  const [f, setF] = useState<string | null>('novo'); const [msg, setMsg] = useState<{ ok?: string; erro?: string } | null>(null);
  const todos = q.data ?? []; const vis = todos.filter((c) => !f || c.status === f);
  const mudar = (id: string, s: string) => mut.mutate({ p_id: id, p_status: s }, { onSuccess: () => setMsg({ ok: 'E-mail atualizado.' }), onError: (e: any) => setMsg({ erro: e.message }) });
  return (
    <Pagina titulo="Caixa de entrada" sub="E-mails recebidos no endereço de suporte da plataforma">
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        <GradeAuto min={160}>{Object.entries(ROT).map(([s, r]) => <Kpi key={s} rotulo={r} valor={String(todos.filter((c) => c.status === s).length)} tom={s === 'novo' && todos.some((c) => c.status === s) ? 'aviso' : 'neutro'} onPress={() => setF(f === s ? null : s)} />)}</GradeAuto>
        <Retorno msg={msg} />
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}><BotaoMini titulo="Todos" ativo={!f} onPress={() => setF(null)} />{Object.entries(ROT).map(([s, r]) => <BotaoMini key={s} titulo={r} ativo={f === s} onPress={() => setF(s)} />)}</View>
        {vis.length ? vis.map((c) => (
          <Painel key={c.id} titulo={c.assunto || '(sem assunto)'} direita={<Selo texto={c.status === 'novo' ? 'Novo' : c.status === 'resolvido' ? 'Resolvido' : 'Em atendimento'} tom={c.status === 'resolvido' ? 'ok' : c.status === 'novo' ? 'aviso' : 'neutro'} />}>
            <Text style={{ color: t.muted }}>{c.de_nome ? `${c.de_nome} · ` : ''}{c.de}{c.empresa ? ` · cliente: ${c.empresa}` : ''} · {fDataHora(c.recebido_em)}{c.anexos ? ` · ${c.anexos} anexo(s) (não exibidos)` : ''}</Text>
            <Text style={{ color: t.fg }} selectable>{c.texto || 'Sem texto disponível.'}</Text>
            {c.erro ? <Text style={{ color: '#DC2626' }}>{c.erro}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <BotaoMini titulo="Responder por e-mail" icone="mail-outline" onPress={() => { void Linking.openURL(`mailto:${c.de}?subject=${encodeURIComponent('Re: ' + (c.assunto ?? ''))}`); }} />
              {c.status !== 'em_andamento' ? <BotaoMini titulo="Em atendimento" onPress={() => mudar(c.id, 'em_andamento')} /> : null}
              {c.status !== 'resolvido' ? <BotaoMini titulo="Marcar como resolvido" icone="checkmark-circle-outline" onPress={() => mudar(c.id, 'resolvido')} /> : <BotaoMini titulo="Reabrir" onPress={() => mudar(c.id, 'novo')} />}
              {c.empresa_id ? <BotaoMini titulo="Ver empresa" onPress={() => router.push(`/admin/empresa/${c.empresa_id}` as any)} /> : null}
            </View>
          </Painel>)) : <Text style={{ color: t.muted }}>Nenhum e-mail nesta situação.</Text>}
      </Estado>
    </Pagina>
  );
}
