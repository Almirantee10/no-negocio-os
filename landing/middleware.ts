import { NextResponse, type NextRequest } from 'next/server';

// crm.* serve somente o CRM (a raiz abre o login). O domínio principal serve a página de vendas
// e manda /admin/crm para o subdomínio. Em localhost e *.vercel.app nada muda (facilita testes).
const CRM_HOST = process.env.NEXT_PUBLIC_CRM_HOST ?? 'crm.nonegocioos.com.br';
export function middleware(req: NextRequest) {
  const host = (req.headers.get('host') ?? '').split(':')[0];
  const { pathname } = req.nextUrl;
  if (host === CRM_HOST) {
    if (pathname === '/') return NextResponse.rewrite(new URL('/admin/crm', req.url));
    if (pathname.startsWith('/admin/crm') || pathname === '/privacidade') return NextResponse.next();
    return NextResponse.redirect(new URL('/', req.url));
  }
  if (host === 'nonegocioos.com.br' && pathname.startsWith('/admin')) return NextResponse.redirect(`https://${CRM_HOST}/`);
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next/|icon.png|apple-icon.png|logo-|produto/|robots.txt|sitemap.xml|favicon).*)'] };
