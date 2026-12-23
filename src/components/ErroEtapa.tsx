import React from 'react';
import { Botao, Cartao, Texto } from './ui';

// Protege uma etapa da O.S.: se algo falhar ao desenhá-la, mostra o aviso (e o motivo) em vez de deixar a tela em branco.
export class ErroEtapa extends React.Component<{ children: React.ReactNode; onVoltar?: () => void }, { erro: Error | null }> {
  state = { erro: null as Error | null };
  static getDerivedStateFromError(erro: Error) { return { erro }; }
  componentDidCatch(erro: Error) { if (typeof console !== 'undefined') console.error('Falha na etapa da O.S.:', erro); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <Cartao testID="erro-etapa">
        <Texto style={{ fontWeight: '800' }}>Não foi possível abrir esta etapa.</Texto>
        <Texto muted>Seus dados já salvos estão preservados. Tente novamente ou volte para a etapa anterior.</Texto>
        <Texto muted style={{ fontSize: 12 }} testID="erro-etapa-detalhe">{String(this.state.erro.message ?? this.state.erro).slice(0, 300)}</Texto>
        <Botao titulo="Tentar novamente" variante="secundario" onPress={() => this.setState({ erro: null })} />
        {this.props.onVoltar ? <Botao titulo="Voltar" variante="secundario" onPress={() => { this.setState({ erro: null }); this.props.onVoltar!(); }} /> : null}
      </Cartao>);
  }
}
