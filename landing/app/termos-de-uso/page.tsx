import type { Metadata } from 'next';
import { DocLegal } from '@/components/DocLegal';
import { legalDoc, legalEmpresa } from '@/lib/legal';
export const metadata: Metadata = { title: 'Termos de Uso | No Negócio O.S.' };
export const dynamic = 'force-dynamic';
export default async function Pagina() {
  const [doc, empresa] = await Promise.all([legalDoc('termos'), legalEmpresa()]);
  return <DocLegal doc={doc} empresa={empresa} titulo="Termos de Uso" />;
}
