import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Carregando, Cartao, Tela, Texto } from '../../src/components/ui';

const contar = async (tabela: string) => { const { count, error } = await supabase.from(tabela).select('id', { count: 'exact', head: true }).eq('ativo', true); if (error) throw error; return count ?? 0; };
export default function AutoInicio() {
  const { empresa } = useSessao(); const eid = empresa?.id;
  const q = useQuery({ queryKey: ['auto', 'resumo', eid], enabled: !!eid, queryFn: async () => {
    const [clientes, veiculos, servicos, pecas, cfg] = await Promise.all([contar('auto_clientes'), contar('auto_veiculos'), contar('auto_servicos'), contar('auto_pecas'), supabase.from('auto_empresa_config').select('configurada_em').maybeSingle()]);
    return { clientes, veiculos, servicos, pecas, configurada: !!cfg.data?.configurada_em };
  } });
  const d = q.data;
  const passos = d ? [
    { ok: d.configurada, rotulo: 'Escolher as especialidades da oficina', rota: '/auto/configuracoes' },
    { ok: d.servicos > 0, rotulo: 'Cadastrar seus serviços', rota: '/auto/servicos' },
    { ok: d.pecas > 0, rotulo: 'Cadastrar suas peças', rota: '/auto/pecas' },
    { ok: d.clientes > 0, rotulo: 'Cadastrar o primeiro cliente', rota: '/auto/clientes' },
    { ok: d.veiculos > 0, rotulo: 'Cadastrar o primeiro veículo', rota: '/auto/veiculos' },
  ] : [];
  return (
    <Tela>
      <Texto style={{ fontSize: 22, fontWeight: '800' }} testID="auto-titulo">{empresa?.nome ?? 'Sua oficina'}</Texto>
      {q.isLoading ? <Carregando /> : q.error ? <Texto muted>Não foi possível carregar o resumo.</Texto> : d ? <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {[['Clientes', d.clientes], ['Veículos', d.veiculos], ['Serviços', d.servicos], ['Peças', d.pecas]].map(([r, n]) => <Cartao key={String(r)} style={{ flexGrow: 1, minWidth: 140 }}><Texto muted>{r}</Texto><Texto style={{ fontSize: 26, fontWeight: '800' }}>{String(n)}</Texto></Cartao>)}
        </View>
        <Cartao><View style={{ gap: 8 }}>
          <Texto style={{ fontWeight: '800', fontSize: 16 }}>Configuração inicial</Texto>
          {passos.map((p) => <View key={p.rotulo} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}><Texto style={{ flex: 1 }}>{p.ok ? '✓ ' : '○ '}{p.rotulo}</Texto>{!p.ok ? <Botao titulo="Abrir" variante="secundario" onPress={() => router.push(p.rota as any)} /> : null}</View>)}
          {passos.every((p) => p.ok) ? <Texto muted>Tudo pronto. A ordem de serviço do Automotivo será liberada nas próximas etapas.</Texto> : <Texto muted>Você pode concluir depois. Nada aqui é obrigatório para usar os cadastros.</Texto>}
        </View></Cartao>
      </> : null}
    </Tela>
  );
}
