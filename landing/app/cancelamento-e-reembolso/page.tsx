import type { Metadata } from 'next';
import { DocLegal } from '@/components/DocLegal';
import { legalDoc, legalEmpresa } from '@/lib/legal';
export const metadata: Metadata = { title: 'Política de Cancelamento e Reembolso | No Negócio O.S.' };
export const dynamic = 'force-dynamic';
export default async function Pagina() {
  const [doc, empresa] = await Promise.all([legalDoc('cancelamento'), legalEmpresa()]);
  return <DocLegal doc={doc} empresa={empresa} titulo="Política de Cancelamento e Reembolso" />;
}
