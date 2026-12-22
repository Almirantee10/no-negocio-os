import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { CampoData } from '../../src/components/CampoData';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { Seletor } from '../../src/components/Seletor';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, EstadoVazio, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';
import { useClientes } from '../../src/lib/queries/clientes';
import { useEquipamentosDoCliente, usePreventivaMut, usePreventivas } from '../../src/lib/queries/preventiva';
import { useSessao } from '../../src/lib/queries/sessao';
import { diasAte, hojeISO, situacaoPrev } from '../../src/lib/preventiva';

const dBR = (iso: string) => iso.split('-').reverse().join('/');
const ROT = { atrasada: 'ATRASADA', proxima: 'Próxima (até 30 dias)', em_dia: 'Em dia' } as const;
export default function Manutencao() {
  const L = useLayout();
  const { pode, empresa } = useSessao(); const editar = pode('cliente.gerenciar');
  const q = usePreventivas(); const m = usePreventivaMut(); const cls = useClientes('');
  const [f, setF] = useState<'todas' | 'atrasada' | 'proxima' | 'em_dia'>('todas'); const [novo, setNovo] = useState(false);
  const [cli, setCli] = useState<string | null>(null); const [eqp, setEqp] = useState<string | null>(null); const eqs = useEquipamentosDoCliente(cli);
  const [desc, setDesc] = useState(''); const [int, setInt] = useState('6'); const [prox, setProx] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  async function salvar() {
    setErro(null); setOk(null); const n = Number(int);
    if (!cli) return setErro('Escolha o cliente.'); if (!desc.trim()) return setErro('Descreva a manutenção (ex.: limpeza do ar-condicionado).');
    if (!Number.isInteger(n) || n < 1 || n > 120) return setErro('Intervalo deve ser de 1 a 120 meses.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(prox)) return setErro('Próxima data no formato AAAA-MM-DD.');
    try { await m.criar.mutateAsync({ cliente_id: cli, equipamento_id: eqp, descricao: desc.trim(), intervalo_meses: n, proxima_em: prox }); setOk('Plano salvo.'); setNovo(false); setCli(null); setEqp(null); setDesc(''); setProx(''); } catch (e: any) { setErro(e.message); }
  }
  const lista = (q.data ?? []).map((p) => ({ p, s: situacaoPrev(p.proxima_em), d: diasAte(p.proxima_em) })).filter((x) => f === 'todas' || x.s === f);
  return (
    <Tela>
      <Cabecalho titulo="Manutenção preventiva" />
      <Texto muted>Planos de revisão periódica por cliente e equipamento. Ao registrar a visita, a próxima data é calculada pelo intervalo.</Texto>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {editar ? (novo ? <Cartao>
        <Titulo>Novo plano</Titulo>
        <Seletor rotulo="Cliente *" opcoes={(cls.data ?? []).map((c: any) => ({ id: c.id, rotulo: c.nome }))} valor={cli} onChange={(v) => { setCli(v); setEqp(null); }} testID="prev-cliente" />
        {cli ? <Seletor rotulo="Equipamento (opcional)" opcoes={(eqs.data ?? []).map((e: any) => ({ id: e.id, rotulo: e.nome, sub: [e.marca, e.modelo].filter(Boolean).join(' ') }))} valor={eqp} onChange={setEqp} placeholder="Nenhum" testID="prev-equip" /> : null}
        <Campo rotulo="O que será feito *" value={desc} onChangeText={setDesc} testID="prev-desc" />
        <Campo rotulo="Repetir a cada (meses) *" value={int} onChangeText={(v) => setInt(v.replace(/\D/g, ''))} keyboardType="number-pad" testID="prev-int" />
        <CampoData rotulo="Próxima visita (AAAA-MM-DD) *" value={prox} onChangeText={setProx} testID="prev-prox" />
        <Botao titulo="Salvar plano" onPress={salvar} carregando={m.criar.isPending} testID="prev-salvar" />
        <Botao titulo="Cancelar" variante="secundario" onPress={() => setNovo(false)} />
      </Cartao> : <Botao titulo="+ Novo plano" onPress={() => { setNovo(true); setOk(null); }} testID="prev-novo" />) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{([['todas', 'Todas'], ['atrasada', 'Atrasadas'], ['proxima', 'Próximas'], ['em_dia', 'Em dia']] as const).map(([id, n]) => <Chip key={id} rotulo={n} ativo={f === id} onPress={() => setF(id)} />)}</View>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar os planos." onTentar={() => q.refetch()} /> : !lista.length ? <EstadoVazio titulo="Nenhum plano" texto="Cadastre revisões periódicas para não perder clientes." /> :
        L.desktop ? <Tabela testID="tabela-manutencao" linhas={lista.map((x) => ({ ...x, id: x.p.id }))} onAbrir={(x: any) => router.push(`/clientes/${x.p.cliente_id}`)} rotuloAbrir="Ver cliente" ordemInicial={{ coluna: 'proxima' }}
          painel={(x: any) => (<>
            <Texto style={{ fontWeight: '800', fontSize: 18 }}>{x.p.descricao}</Texto>
            <Texto muted>{x.p.clientes?.nome ?? '—'}{x.p.equipamentos?.nome ? ` · ${x.p.equipamentos.nome}` : ''}</Texto>
            <Texto style={{ fontWeight: '800', color: x.s === 'atrasada' ? '#d33' : undefined }}>{ROT[x.s as keyof typeof ROT]} · {dBR(x.p.proxima_em)}</Texto>
            {x.p.ultima_em ? <Texto muted>Última visita: {dBR(x.p.ultima_em)}</Texto> : null}
            {editar ? <><Botao titulo="Registrar visita realizada" onPress={() => m.realizar.mutate(x.p)} carregando={m.realizar.isPending} testID={`prev-realizar-${x.p.descricao}`} />
              <Botao titulo="Encerrar plano" variante="perigo" onPress={() => m.encerrar.mutate(x.p.id)} /></> : null}
          </>)} colunas={[
          { id: 'plano', titulo: 'Plano', flex: 2, render: (x: any) => x.p.descricao, valor: (x: any) => x.p.descricao },
          { id: 'cliente', titulo: 'Cliente', flex: 2, render: (x: any) => x.p.clientes?.nome ?? '—', valor: (x: any) => x.p.clientes?.nome },
          { id: 'intervalo', titulo: 'Intervalo', flex: 1, render: (x: any) => `${x.p.intervalo_meses} mês(es)`, valor: (x: any) => x.p.intervalo_meses },
          { id: 'proxima', titulo: 'Próxima', flex: 1, render: (x: any) => dBR(x.p.proxima_em), valor: (x: any) => x.p.proxima_em },
          { id: 'situacao', titulo: 'Situação', flex: 1, render: (x: any) => ROT[x.s as keyof typeof ROT], valor: (x: any) => x.d },
        ]} /> :
        lista.map(({ p, s, d }) => (
          <Cartao key={p.id}>
            <Texto style={{ fontWeight: '700' }} testID={`prev-${p.descricao}`}>{p.descricao}</Texto>
            <Texto muted>{p.clientes?.nome ?? '—'}{p.equipamentos?.nome ? ` · ${p.equipamentos.nome}` : ''} · a cada {p.intervalo_meses} mês(es)</Texto>
            <Texto style={{ fontWeight: '800', color: s === 'atrasada' ? '#d33' : undefined }}>{ROT[s]} · {dBR(p.proxima_em)}{s === 'atrasada' ? ` (${-d} dia(s))` : d >= 0 ? ` (em ${d} dia(s))` : ''}</Texto>
            {p.ultima_em ? <Texto muted>Última visita: {dBR(p.ultima_em)}</Texto> : null}
            <Botao titulo="Ver cliente" variante="secundario" onPress={() => router.push(`/clientes/${p.cliente_id}`)} style={{ minHeight: 44 }} />
            {p.clientes?.whatsapp ? <Botao titulo="Lembrar cliente (WhatsApp)" variante="secundario" style={{ minHeight: 44 }} onPress={() => Linking.openURL(`https://wa.me/55${p.clientes!.whatsapp!.replace(/\D/g, '').replace(/^55/, '')}?text=${encodeURIComponent(`Olá, ${p.clientes!.nome}! Aqui é da ${empresa?.nome ?? 'nossa empresa'}. Está chegando a hora da manutenção preventiva: ${p.descricao}. Quer agendar?`)}`)} /> : null}
            {editar ? <><Botao titulo="Registrar visita realizada" onPress={() => m.realizar.mutate(p)} carregando={m.realizar.isPending} style={{ minHeight: 44 }} testID={`prev-realizar-${p.descricao}`} />
              <Botao titulo="Encerrar plano" variante="perigo" onPress={() => m.encerrar.mutate(p.id)} style={{ minHeight: 44 }} /></> : null}
          </Cartao>))}
    </Tela>
  );
}
