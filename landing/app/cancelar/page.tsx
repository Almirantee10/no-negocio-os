import type { Metadata } from 'next';
import { CancelarForm } from '@/components/CancelarForm';
export const metadata: Metadata = { title: 'Solicitar cancelamento | No Negócio O.S.', robots: { index: false } };
export default function Cancelar() {
  return (<main className="secao"><div className="wrap estreito" style={{ lineHeight: 1.6 }}>
    <p><a href="/">← Voltar</a></p><h1>Cancelamento e reembolso</h1>
    <CancelarForm />
    <p style={{ marginTop: 18 }}><a href="/cancelamento-e-reembolso">Ler a Política de Cancelamento e Reembolso</a></p>
  </div></main>);
}
