import React from 'react';
import { formatBRL } from '../lib/money';
import type { CondPag } from '../lib/pagamento';
import { Botao, Cartao, Erro, Sucesso, Texto } from './ui';
import { CamposPagamento } from './CamposPagamento';

// Etapa "Pagamento" (antes da assinatura). Definir as condições não registra recebimento nem gera cobrança.
export function EtapaPagamento({ total, valor, onChange, onPrevia, carregandoPrevia, erroPrevia, onWhats, enviandoWhats, avisoPrevia }: { onWhats?: () => void; enviandoWhats?: boolean; avisoPrevia?: string | null; total: number; valor: CondPag; onChange: (p: Partial<CondPag>) => void; onPrevia?: () => void; carregandoPrevia?: boolean; erroPrevia?: string | null }) {
  return (
    <Cartao testID="etapa-pagamento">
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>Pagamento</Texto>
      <Texto muted>Valor total da O.S.</Texto>
      <Texto style={{ fontWeight: '800', fontSize: 24 }} testID="pag-total">{formatBRL(total)}</Texto>
      <CamposPagamento total={total} valor={valor} onChange={onChange} />
      <Texto muted style={{ fontSize: 13 }}>Definir as condições não registra recebimento nem gera cobrança: a conta a receber só é criada ao finalizar a O.S.</Texto>
      {onPrevia ? <Botao titulo="Visualizar prévia da O.S. em PDF" variante="secundario" icone="document-text-outline" onPress={onPrevia} carregando={!!carregandoPrevia} testID="previa-pdf" /> : null}
      {onWhats ? <Botao titulo="Enviar no WhatsApp do cliente" variante="secundario" icone="logo-whatsapp" onPress={onWhats} carregando={!!enviandoWhats} testID="previa-whats" /> : null}
      {avisoPrevia ? <Sucesso mensagem={avisoPrevia} /> : null}
      {erroPrevia ? <Erro mensagem={erroPrevia} /> : null}
    </Cartao>
  );
}
