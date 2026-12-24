import type { Metadata } from 'next';
import { CrmApp } from '@/components/crm/CrmApp';
import './crm.css';
export const metadata: Metadata = { title: 'CRM | No Negócio O.S.', robots: { index: false, follow: false } };
export default function Page() { return <CrmApp />; }
