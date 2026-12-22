import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useModelos, useRecebimentoMut } from '../../src/lib/queries/recebimento';
import { MODELOS_PADRAO, TIPOS_EQUIPAMENTO, normalizaModelo } from '../../src/lib/recebimento';
import { Botao, Cabecalho, Campo, Carregando, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

// Modelos editáveis do checklist de recebimento, por tipo de equipamento (um item por linha).
export default function Checklists() {
  const q = useModelos(); const { salvarModelo } = useRecebimentoMut(); const [tipo, setTipo] = useState<string>(TIPOS_EQUIPAMENTO[0]); const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  useEffect(() => { setOk(null); setErro(null); }, [tipo]);
  useEffect(() => { if (q.data) setTexto((q.data.mapa[tipo] ?? []).join('\n')); }, [tipo, q.data]);
  async function salvar() { setErro(null); setOk(null); const itens = normalizaModelo(texto); if (!itens.length) return setErro('O modelo precisa ter pelo menos um item.'); try { await salvarModelo.mutateAsync({ tipo, itens }); setOk('Modelo salvo. Vale para os próximos recebimentos.'); } catch (e: any) { setErro(e.message); } }
  async function restaurar() { setErro(null); setOk(null); try { await salvarModelo.mutateAsync({ tipo, itens: null }); setTexto(MODELOS_PADRAO[tipo].join('\n')); setOk('Modelo padrão restaurado.'); } catch (e: any) { setErro(e.message); } }
  return (
    <Tela>
      <Cabecalho titulo="Modelos de checklist" />
      <Texto muted>Itens conferidos no recebimento de cada tipo de equipamento. Cada item pode ficar em: boas condições, avaria, não testado ou não se aplica. O recebimento já feito não muda.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TIPOS_EQUIPAMENTO.map((x) => <Chip key={x} rotulo={x} ativo={tipo === x} onPress={() => setTipo(x)} />)}</View>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar os modelos." onTentar={() => q.refetch()} /> : <>
        {q.data?.personalizados.has(tipo) ? <Texto muted>Modelo personalizado da sua empresa.</Texto> : <Texto muted>Modelo padrão do sistema.</Texto>}
        <Campo rotulo="Itens (um por linha)" value={texto} onChangeText={setTexto} multiline testID="modelo-itens" />
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        <Botao titulo="Salvar modelo" onPress={salvar} carregando={salvarModelo.isPending} testID="modelo-salvar" />
        {q.data?.personalizados.has(tipo) ? <Botao titulo="Restaurar modelo padrão" variante="secundario" onPress={restaurar} /> : null}
      </>}
    </Tela>
  );
}
