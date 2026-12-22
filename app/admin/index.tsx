import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useEhAdmin } from '../../src/lib/queries/assinatura';
import { ROTULO_STATUS } from '../../src/lib/assinatura';
import { formatBRL } from '../../src/lib/money';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

const dBR = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');
const PERIODOS = [{ id: 'tudo', r: 'Tudo', d: null }, { id: '30', r: '30 dias', d: 30 }, { id: '90', r: '90 dias', d: 90 }, { id: '365', r: '12 meses', d: 365 }] as const;
const ACOES = [{ id: 'liberar', r: 'Liberar acesso', val: true }, { id: 'cortesia', r: 'Cortesia', val: true }, { id: 'bloquear', r: 'Bloquear' }, { id: 'reativar', r: 'Reativar' },
  { id: 'prorrogar', r: 'Prorrogar teste', dias: true }, { id: 'dias_extras', r: 'Dias adicionais', dias: true }, { id: 'desconto', r: 'Desconto', pct: true }] as const;
const fimDoDia = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T23:59:59-03:00`).toISOString() : null);

function Kpi({ rotulo, valor, id }: { rotulo: string; valor: string; id?: string }) {
  return <Cartao testID={id}><Texto muted>{rotulo}</Texto><Texto style={{ fontWeight: '800', fontSize: 22 }}>{valor}</Texto></Cartao>;
}

function Resumo() {
  const [per, setPer] = useState<string>('tudo'); const [seg, setSeg] = useState<string | null>(null); const [st, setSt] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['admin-resumo', per, seg, st], queryFn: async () => {
    const d = PERIODOS.find((x) => x.id === per)!.d; const de = d ? new Date(Date.now() - d * 86400000).toISOString() : null;
    const { data, error } = await supabase.rpc('admin_resumo', { p_de: de, p_ate: null, p_segmento: seg, p_status: st }); if (error) throw new Error('falha'); return data as any; } });
  const r = q.data; const ps = r?.por_status ?? {};
  return (
    <>
      <Texto muted>Período</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.map((p) => <Chip key={p.id} rotulo={p.r} ativo={per === p.id} onPress={() => setPer(p.id)} />)}</View>
      <Texto muted>Segmento</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[null, 'agro', 'urbano', 'interna'].map((s) => <Chip key={String(s)} rotulo={s ?? 'Todos'} ativo={seg === s} onPress={() => setSeg(s)} />)}</View>
      <Texto muted>Status</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[null, 'em_teste', 'teste_expirado', 'ativa', 'vencida', 'cancelada', 'cortesia'].map((s) => <Chip key={String(s)} rotulo={s ? ROTULO_STATUS[s as keyof typeof ROTULO_STATUS] : 'Todos'} ativo={st === s} onPress={() => setSt(s)} />)}</View>
      {q.isLoading ? <Carregando /> : q.error || !r ? <Erro mensagem="Não foi possível carregar os indicadores." onTentar={() => q.refetch()} /> : (
        <View style={{ gap: 10 }} testID="admin-kpis">
          <Titulo>Empresas</Titulo>
          <Kpi id="kpi-total" rotulo="Total de empresas" valor={String(r.total)} />
          <Kpi rotulo="Em teste gratuito" valor={String(ps.em_teste ?? 0)} /><Kpi rotulo="Teste expirado" valor={String(ps.teste_expirado ?? 0)} />
          <Kpi rotulo="Assinaturas ativas" valor={String(ps.ativa ?? 0)} /><Kpi rotulo="Assinaturas vencidas" valor={String(ps.vencida ?? 0)} />
          <Kpi rotulo="Assinaturas canceladas" valor={String(ps.cancelada ?? 0)} /><Kpi rotulo="Em cortesia" valor={String(ps.cortesia ?? 0)} />
          <Titulo>Crescimento</Titulo>
          <Kpi rotulo="Novos cadastros (período)" valor={String(r.novos_cadastros)} /><Kpi rotulo="Novas assinaturas (período)" valor={String(r.novas_assinaturas)} />
          <Kpi rotulo="Conversão do teste gratuito" valor={`${r.conversao_pct}%`} /><Kpi rotulo="Taxa de cancelamento" valor={`${r.cancelamento_pct}%`} />
          <Kpi rotulo="Crescimento mensal (cadastros)" valor={r.crescimento_pct == null ? '—' : `${r.crescimento_pct}%`} />
          <Titulo>Receita</Titulo>
          <Kpi id="kpi-mrr" rotulo="Receita recorrente mensal contratada (MRR)" valor={formatBRL(Number(r.mrr))} /><Kpi rotulo="Receita recorrente anual estimada (ARR)" valor={formatBRL(Number(r.arr))} />
          <Kpi id="kpi-recebido" rotulo="Valores efetivamente recebidos (período)" valor={formatBRL(Number(r.recebido))} /><Kpi rotulo="Valores pendentes" valor={formatBRL(Number(r.pendente))} />
          <Titulo>Clientes por segmento</Titulo>
          {Object.keys(r.por_segmento ?? {}).length ? Object.entries(r.por_segmento).map(([k, v]) => <Kpi key={k} rotulo={k} valor={String(v)} />) : <Texto muted>Sem dados.</Texto>}
        </View>)}
    </>
  );
}

function Empresas() {
  const qc = useQueryClient(); const [busca, setBusca] = useState(''); const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['admin-empresas'], queryFn: async () => { const { data, error } = await supabase.rpc('admin_empresas'); if (error) throw new Error('falha'); return (data ?? []) as any[]; } });
  const det = useQuery({ queryKey: ['admin-detalhe', sel], enabled: !!sel, queryFn: async () => { const { data, error } = await supabase.rpc('admin_empresa_detalhe', { p_empresa: sel }); if (error) throw new Error('falha'); return data as any; } });
  const [acao, setAcao] = useState<string>('liberar'); const [motivo, setMotivo] = useState(''); const [validade, setValidade] = useState(''); const [dias, setDias] = useState(''); const [pct, setPct] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [ocupado, setOcupado] = useState(false);
  const lista = (q.data ?? []).filter((x) => !busca.trim() || `${x.nome} ${x.email} ${x.responsavel}`.toLowerCase().includes(busca.trim().toLowerCase()));
  const e = (q.data ?? []).find((x) => x.id === sel); const a = ACOES.find((x) => x.id === acao)!;

  async function aplicar() {
    setErro(null); setOk(null); setOcupado(true);
    try {
      if (acao === 'desconto') { const { error } = await supabase.rpc('admin_desconto', { p_empresa: sel, p_pct: Number(pct.replace(',', '.')), p_motivo: motivo }); if (error) throw error; }
      else {
        const v = 'val' in a && a.val ? fimDoDia(validade) : null; if ('val' in a && a.val && acao === 'liberar' && !v) throw new Error('Informe a validade no formato AAAA-MM-DD.');
        const { error } = await supabase.rpc('admin_liberar', { p_empresa: sel, p_tipo: acao, p_motivo: motivo, p_valido_ate: v ?? (acao === 'cortesia' && validade ? fimDoDia(validade) : null), p_dias: 'dias' in a && a.dias ? Number(dias) : null });
        if (error) throw error;
      }
      setOk('Ação registrada.'); setMotivo(''); setValidade(''); setDias(''); setPct('');
      void qc.invalidateQueries({ queryKey: ['admin-empresas'] }); void qc.invalidateQueries({ queryKey: ['admin-detalhe'] }); void qc.invalidateQueries({ queryKey: ['admin-resumo'] });
    } catch (x: any) { setErro(String(x?.message ?? 'Não foi possível aplicar.').replace(/^.*?: /, '')); } finally { setOcupado(false); }
  }
  return (
    <>
      <Campo rotulo="Buscar empresa, proprietário ou e-mail" value={busca} onChangeText={setBusca} testID="admin-busca" />
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar as empresas." onTentar={() => q.refetch()} /> : lista.map((x) => (
        <Cartao key={x.id} testID={`emp-${x.nome}`} onPress={() => { setSel(x.id); setOk(null); setErro(null); }}>
          <Texto style={{ fontWeight: '700' }}>{x.nome}</Texto>
          <Texto muted>{x.responsavel ?? '—'} · {x.email ?? '—'} · {x.telefone ?? 'sem telefone'}</Texto>
          <Texto muted>{(x.segmento ?? []).join(', ') || '—'} · {x.usuarios} usuário(s) · {x.os} O.S. · cadastro {dBR(x.criado_em)} · último acesso {dBR(x.ultimo_acesso)}</Texto>
          <Texto style={{ fontWeight: '800' }}>{ROTULO_STATUS[x.estado.status as keyof typeof ROTULO_STATUS] ?? x.estado.status}{x.estado.acesso === 'leitura' ? ' · somente leitura' : ''}</Texto>
        </Cartao>))}
      {e ? (
        <Cartao testID="admin-detalhe">
          <Titulo>{e.nome}</Titulo>
          <Texto>CPF/CNPJ: {e.doc ?? '—'}</Texto>
          <Texto>Teste: {dBR(e.estado.trial_inicio)} → {dBR(e.estado.trial_fim)} · restam {e.estado.dias_restantes ?? '—'} dia(s)</Texto>
          <Texto>Próximo vencimento: {dBR(e.estado.proximo_vencimento)} · acesso até {dBR(e.estado.acesso_ate ?? e.estado.periodo_fim)}</Texto>
          <Texto muted>Desconto atual: {e.estado.desconto_pct ?? 0}% · valor {formatBRL(Number(e.estado.preco_final ?? 0))}</Texto>
          <Titulo>Liberações e bloqueios</Titulo>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ACOES.map((x) => <Chip key={x.id} rotulo={x.r} ativo={acao === x.id} onPress={() => setAcao(x.id)} testID={`acao-${x.id}`} />)}</View>
          {'val' in a && a.val ? <Campo rotulo={acao === 'cortesia' ? 'Encerramento (AAAA-MM-DD, vazio = sem fim)' : 'Validade (AAAA-MM-DD) *'} value={validade} onChangeText={setValidade} testID="adm-validade" /> : null}
          {'dias' in a && a.dias ? <Campo rotulo="Quantidade de dias *" value={dias} onChangeText={setDias} keyboardType="number-pad" testID="adm-dias" /> : null}
          {'pct' in a && a.pct ? <Campo rotulo="Desconto (%) *" value={pct} onChangeText={setPct} keyboardType="decimal-pad" testID="adm-pct" /> : null}
          <Campo rotulo="Motivo *" value={motivo} onChangeText={setMotivo} testID="adm-motivo" />
          {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
          <Botao titulo="Aplicar" onPress={aplicar} carregando={ocupado} testID="adm-aplicar" />
          <Titulo>Pagamentos</Titulo>
          {(det.data?.pagamentos ?? []).length ? det.data.pagamentos.map((p: any) => <Texto key={p.id}>{formatBRL(Number(p.valor))} · {p.status} · venc. {p.vencimento ? p.vencimento.split('-').reverse().join('/') : '—'}</Texto>) : <Texto muted>Nenhum pagamento.</Texto>}
          <Titulo>Histórico de liberações</Titulo>
          {(det.data?.liberacoes ?? []).length ? det.data.liberacoes.map((l: any) => <Texto key={l.id} muted>{dBR(l.criado_em)} · {l.tipo} · {l.motivo}{l.valido_ate ? ` · até ${dBR(l.valido_ate)}` : ''}</Texto>) : <Texto muted>Nenhuma.</Texto>}
        </Cartao>) : null}
    </>
  );
}

function Configuracao() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-config'], queryFn: async () => { const { data, error } = await supabase.rpc('admin_config'); if (error) throw new Error('falha'); return data as any; } });
  const [preco, setPreco] = useState<string | null>(null); const [trial, setTrial] = useState<string | null>(null); const [tol, setTol] = useState<string | null>(null);
  const [cod, setCod] = useState(''); const [cpct, setCpct] = useState(''); const [cval, setCval] = useState(''); const [cmax, setCmax] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  if (q.isLoading) return <Carregando />; if (q.error || !q.data) return <Erro mensagem="Não foi possível carregar a configuração." onTentar={() => q.refetch()} />;
  const c = q.data;
  const rodar = async (fn: () => PromiseLike<{ error: any }>, msg: string) => { setErro(null); setOk(null); const { error } = await fn(); if (error) setErro(String(error.message).replace(/^.*?: /, '')); else { setOk(msg); void qc.invalidateQueries({ queryKey: ['admin-config'] }); } };
  return (
    <>
      <Cartao>
        <Titulo>Valor e prazos</Titulo>
        <Campo rotulo="Valor mensal (R$)" value={preco ?? String(c.preco).replace('.', ',')} onChangeText={setPreco} keyboardType="decimal-pad" testID="cfg-preco" />
        <Campo rotulo="Dias de teste gratuito" value={trial ?? String(c.trial_dias)} onChangeText={setTrial} keyboardType="number-pad" testID="cfg-trial" />
        <Campo rotulo="Dias de tolerância após o vencimento" value={tol ?? String(c.tolerancia_dias)} onChangeText={setTol} keyboardType="number-pad" testID="cfg-tol" />
        <Texto muted>O novo valor vale para novas contratações. Assinaturas já criadas no Asaas mantêm o valor atual até serem recriadas.</Texto>
        <Botao titulo="Salvar" testID="cfg-salvar" onPress={() => rodar(() => supabase.rpc('admin_config_salvar', { p_preco: Number((preco ?? String(c.preco)).replace(',', '.')), p_trial: Number(trial ?? c.trial_dias), p_tolerancia: Number(tol ?? c.tolerancia_dias) }) as any, 'Configuração salva.')} />
      </Cartao>
      <Cartao>
        <Titulo>Cupons promocionais</Titulo>
        <Campo rotulo="Código" value={cod} onChangeText={setCod} autoCapitalize="characters" testID="cupom-codigo" />
        <Campo rotulo="Desconto (%)" value={cpct} onChangeText={setCpct} keyboardType="decimal-pad" testID="cupom-pct" />
        <Campo rotulo="Validade (AAAA-MM-DD, opcional)" value={cval} onChangeText={setCval} />
        <Campo rotulo="Máximo de usos (opcional)" value={cmax} onChangeText={setCmax} keyboardType="number-pad" />
        <Botao titulo="Criar cupom" testID="cupom-criar" onPress={() => rodar(async () => { const r = await supabase.rpc('admin_cupom_criar', { p_codigo: cod, p_pct: Number(cpct.replace(',', '.')), p_valido_ate: fimDoDia(cval), p_max_usos: cmax ? Number(cmax) : null }); if (!r.error) { setCod(''); setCpct(''); setCval(''); setCmax(''); } return r; }, 'Cupom criado.')} />
        {(c.cupons ?? []).map((x: any) => (
          <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Texto style={{ flex: 1, minWidth: 160 }}>{x.codigo} · {x.desconto_pct}% · {x.usos}{x.max_usos ? `/${x.max_usos}` : ''} uso(s){x.valido_ate ? ` · até ${dBR(x.valido_ate)}` : ''}{x.ativo ? '' : ' · inativo'}</Texto>
            <Chip rotulo={x.ativo ? 'Desativar' : 'Ativar'} onPress={() => rodar(() => supabase.rpc('admin_cupom_ativo', { p_id: x.id, p_ativo: !x.ativo }) as any, 'Cupom atualizado.')} />
          </View>))}
      </Cartao>
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
    </>
  );
}

// Área exclusiva dos donos da plataforma: separada do painel das empresas clientes.
export default function Admin() {
  const adm = useEhAdmin(); const [aba, setAba] = useState<'resumo' | 'empresas' | 'config'>('resumo');
  if (adm.isLoading) return <Tela><Cabecalho titulo="Administração" /><Carregando /></Tela>;
  if (!adm.data) return <Tela><Cabecalho titulo="Administração" /><Erro mensagem="Acesso restrito aos administradores da plataforma." /></Tela>;
  return (
    <Tela>
      <Cabecalho titulo="Administração da plataforma" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip rotulo="Indicadores" ativo={aba === 'resumo'} onPress={() => setAba('resumo')} testID="aba-resumo" />
        <Chip rotulo="Empresas" ativo={aba === 'empresas'} onPress={() => setAba('empresas')} testID="aba-empresas" />
        <Chip rotulo="Valores e cupons" ativo={aba === 'config'} onPress={() => setAba('config')} testID="aba-config" />
      </View>
      {aba === 'resumo' ? <Resumo /> : aba === 'empresas' ? <Empresas /> : <Configuracao />}
    </Tela>
  );
}
