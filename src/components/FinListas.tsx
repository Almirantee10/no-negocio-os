import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { vencida } from '../lib/queries/financeiro';
import { formatBRL } from '../lib/money';
import { AcoesParcela } from './AcoesParcela';
import { PixQr } from './PixQr';
import { Botao, Campo } from './ui';
import { Seletor } from './Seletor';
import { EsqueletoCartoesOs, EstadoLista } from './EstadosOs';
import { AbasContador, BotaoCartao, BotaoMais, CartaoPadrao, Pilula, casa, useLimite } from './ListaPadrao';

const dataBR = (d: string) => d.split('-').reverse().join('/');
const COR = { verde: ['#15803D', '#16A34A1F'], amarelo: ['#A16207', '#EAB3081F'], vermelho: ['#DC2626', '#DC26261F'], azul: ['#2563EB', '#2563EB1F'], cinza: ['#6B7280', '#6B72801F'] } as const;

// Contas a receber: cartões com situação em cor suave (verde recebido, amarelo a vencer, vermelho vencido, azul parcial), abas com contadores, busca, ordenação e "carregar mais".
export function ListaReceber({ q, editar, empresa, onFeito }: { q: { data?: any[]; isLoading: boolean; error: unknown; refetch: () => void }; editar: boolean; empresa: any; onFeito: (m: string) => void }) {
  const t = useTheme(); const [aba, setAba] = useState('todas'); const [busca, setBusca] = useState(''); const [ordem, setOrdem] = useState('vencimento'); const [pixId, setPixId] = useState<string | null>(null);
  const situ = (p: any) => (vencida(p.vencimento, p.status) ? 'vencida' : p.status === 'parcial' ? 'parcial' : 'avencer');
  const ABAS = [{ id: 'todas', rotulo: 'Todas' }, { id: 'avencer', rotulo: 'A vencer' }, { id: 'vencida', rotulo: 'Vencidas' }, { id: 'parcial', rotulo: 'Parciais' }];
  const dados = q.data ?? [];
  const lista = useMemo(() => {
    const l = dados.filter((p) => (aba === 'todas' || situ(p) === aba) && (!busca.trim() || casa(busca, [p.contas_receber?.clientes?.nome, p.contas_receber?.ordens_servico?.numero, p.contas_receber?.descricao, formatBRL(p.valor)])));
    const cmp: Record<string, (a: any, b: any) => number> = { vencimento: (a, b) => a.vencimento.localeCompare(b.vencimento), maior: (a, b) => (b.valor - b.pago) - (a.valor - a.pago), cliente: (a, b) => String(a.contas_receber?.clientes?.nome ?? '').localeCompare(String(b.contas_receber?.clientes?.nome ?? ''), 'pt-BR') };
    return [...l].sort(cmp[ordem] ?? cmp.vencimento!);
  }, [dados, aba, busca, ordem]);
  const { limite, mais } = useLimite([aba, busca, ordem]);
  if (q.isLoading) return <EsqueletoCartoesOs />;
  if (q.error && !q.data) return <EstadoLista testID="rec-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={q.refetch} />;
  if (!dados.length) return <EstadoLista testID="rec-vazio" icone="cash-outline" titulo="Nada a receber" texto="Quando você finalizar uma O.S., o valor aparece aqui." />;
  const totalSaldo = lista.reduce((a, p) => a + (p.valor - p.pago), 0);
  return (
    <View style={{ gap: 12 }}>
      <AbasContador abas={ABAS.map((a) => ({ ...a, n: dados.filter((p) => a.id === 'todas' || situ(p) === a.id).length }))} ativa={aba} onChange={setAba} />
      <Campo rotulo="Buscar: cliente, nº da O.S. ou valor" value={busca} onChangeText={setBusca} testID="rec-busca" />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1, maxWidth: 260 }}><Seletor rotulo="Ordenar por" opcoes={[{ id: 'vencimento', rotulo: 'Vencimento' }, { id: 'maior', rotulo: 'Maior saldo' }, { id: 'cliente', rotulo: 'Nome do cliente' }]} valor={ordem} onChange={(v) => setOrdem((v as string) || 'vencimento')} testID="rec-ordem" /></View>
        <Text style={{ color: t.muted, paddingBottom: 14 }}>Saldo listado: {formatBRL(totalSaldo)}</Text>
      </View>
      {!lista.length ? <EstadoLista testID="rec-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou escolher outra aba." acao="Limpar filtros" onAcao={() => { setBusca(''); setAba('todas'); }} /> : lista.slice(0, limite).map((p) => {
        const s = situ(p); const [cor, fundo] = s === 'vencida' ? COR.vermelho : s === 'parcial' ? COR.azul : COR.amarelo; const saldo = p.valor - p.pago; const c = p.contas_receber;
        return (
          <CartaoPadrao key={p.id} testID={`rec-card-${p.id}`}
            topoEsq={<Pilula rotulo={s === 'vencida' ? 'Vencida' : s === 'parcial' ? 'Recebimento parcial' : 'A vencer'} cor={cor} fundo={fundo} icone={s === 'vencida' ? 'alert-circle-outline' : s === 'parcial' ? 'pie-chart-outline' : 'time-outline'} />}
            topoDir={<Text style={{ color: t.muted, fontSize: 13 }}>Vence {dataBR(p.vencimento)}</Text>}
            titulo={c?.clientes?.nome ?? 'Cliente'}
            campos={[{ rotulo: 'O.S. vinculada', valor: c?.ordens_servico ? `#${c.ordens_servico.numero}` : null }, { rotulo: `Parcela ${p.numero} — valor`, valor: formatBRL(p.valor) }, { rotulo: 'Recebido', valor: p.pago > 0 ? formatBRL(p.pago) : null }, { rotulo: 'Saldo pendente', valor: formatBRL(saldo) }, { rotulo: 'Descrição', valor: c?.descricao }]}
            rodapeEsq={c?.os_id ? <BotaoCartao testID={`rec-os-${p.id}`} rotulo="Abrir O.S." icone="document-text-outline" onPress={() => router.push(`/os/${c.os_id}`)} /> : undefined}
            rodapeDir={empresa?.chave_pix ? <BotaoCartao rotulo={pixId === p.id ? 'Ocultar Pix' : 'QR Pix'} icone="qr-code-outline" onPress={() => setPixId(pixId === p.id ? null : p.id)} /> : undefined}>
          </CartaoPadrao>
        );
      }).map((cartao, i) => { const p = lista[i]!; const saldo = p.valor - p.pago; const c = p.contas_receber; return (
        <View key={p.id} style={{ gap: 8 }}>
          {cartao}
          {editar ? <AcoesParcela parcela={{ id: p.id, numero: p.numero, valor: p.valor, pago: p.pago, vencimento: p.vencimento, status: p.status }} onFeito={onFeito} /> : null}
          {empresa?.chave_pix && pixId === p.id ? <PixQr chave={empresa.chave_pix} valor={saldo} nome={empresa.nome} cidade={empresa.endereco?.cidade ?? 'BRASIL'} txid={`OS${c?.ordens_servico?.numero ?? ''}P${p.numero}`} /> : null}
        </View>); })}
      <BotaoMais total={lista.length} limite={limite} onMais={mais} />
    </View>
  );
}

export function ListaPagar({ q, editar, onBaixar }: { q: { data?: any[]; isLoading: boolean; error: unknown; refetch: () => void }; editar: boolean; onBaixar: (id: string) => void }) {
  const t = useTheme(); const [aba, setAba] = useState('todas'); const [busca, setBusca] = useState(''); const [ordem, setOrdem] = useState('vencimento');
  const situ = (x: any) => (x.status === 'paga' ? 'paga' : vencida(x.vencimento, x.status) ? 'vencida' : 'aberta');
  const ABAS = [{ id: 'todas', rotulo: 'Todas' }, { id: 'aberta', rotulo: 'Em aberto' }, { id: 'vencida', rotulo: 'Vencidas' }, { id: 'paga', rotulo: 'Pagas' }];
  const dados = q.data ?? [];
  const lista = useMemo(() => {
    const l = dados.filter((x) => (aba === 'todas' || situ(x) === aba) && (!busca.trim() || casa(busca, [x.descricao, x.fornecedor, x.categoria, formatBRL(x.valor)])));
    const cmp: Record<string, (a: any, b: any) => number> = { vencimento: (a, b) => a.vencimento.localeCompare(b.vencimento), maior: (a, b) => b.valor - a.valor, descricao: (a, b) => String(a.descricao).localeCompare(String(b.descricao), 'pt-BR') };
    return [...l].sort(cmp[ordem] ?? cmp.vencimento!);
  }, [dados, aba, busca, ordem]);
  const { limite, mais } = useLimite([aba, busca, ordem]);
  if (q.isLoading) return <EsqueletoCartoesOs />;
  if (q.error && !q.data) return <EstadoLista testID="pag-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={q.refetch} />;
  if (!dados.length) return <EstadoLista testID="pag-vazio" icone="receipt-outline" titulo="Nenhuma despesa" texto="Cadastre peças, combustível e outros custos." />;
  return (
    <View style={{ gap: 12 }}>
      <AbasContador abas={ABAS.map((a) => ({ ...a, n: dados.filter((x) => a.id === 'todas' || situ(x) === a.id).length }))} ativa={aba} onChange={setAba} />
      <Campo rotulo="Buscar: descrição, fornecedor ou categoria" value={busca} onChangeText={setBusca} testID="pag-busca" />
      <View style={{ maxWidth: 260 }}><Seletor rotulo="Ordenar por" opcoes={[{ id: 'vencimento', rotulo: 'Vencimento' }, { id: 'maior', rotulo: 'Maior valor' }, { id: 'descricao', rotulo: 'Descrição' }]} valor={ordem} onChange={(v) => setOrdem((v as string) || 'vencimento')} testID="pag-ordem" /></View>
      {!lista.length ? <EstadoLista testID="pag-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou escolher outra aba." acao="Limpar filtros" onAcao={() => { setBusca(''); setAba('todas'); }} /> : lista.slice(0, limite).map((x) => {
        const s = situ(x); const [cor, fundo] = s === 'paga' ? COR.verde : s === 'vencida' ? COR.vermelho : COR.amarelo;
        return (
          <CartaoPadrao key={x.id} testID={`pag-card-${x.id}`}
            topoEsq={<Pilula rotulo={s === 'paga' ? 'Paga' : s === 'vencida' ? 'Vencida' : 'Em aberto'} cor={cor} fundo={fundo} icone={s === 'paga' ? 'checkmark-circle-outline' : s === 'vencida' ? 'alert-circle-outline' : 'time-outline'} />}
            topoDir={<Text style={{ color: t.muted, fontSize: 13 }}>{s === 'paga' ? `Paga em ${dataBR((x.pago_em ?? '').slice(0, 10))}` : `Vence ${dataBR(x.vencimento)}`}</Text>}
            titulo={x.descricao}
            campos={[{ rotulo: 'Valor', valor: formatBRL(x.valor) }, { rotulo: 'Fornecedor', valor: x.fornecedor }, { rotulo: 'Categoria', valor: x.categoria }]}
            rodapeEsq={editar && x.status === 'aberta' ? <BotaoCartao principal testID={`pag-baixar-${x.id}`} rotulo="Dar baixa (paga)" icone="checkmark-outline" onPress={() => onBaixar(x.id)} /> : undefined} />);
      })}
      <BotaoMais total={lista.length} limite={limite} onMais={mais} />
    </View>
  );
}
