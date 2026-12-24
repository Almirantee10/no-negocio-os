import type { Metadata } from 'next';
import { MeusDados } from '@/components/MeusDados';
import { SITE, whatsappUrl } from '@/lib/config';
export const metadata: Metadata = { title: 'Política de privacidade | No Negócio O.S.' };
export default function Privacidade() {
  const w = whatsappUrl();
  return (<main className="secao"><div className="wrap estreito" style={{ lineHeight: 1.6 }}>
    <p><a href="/">← Voltar</a></p>
    <h1>Política de privacidade</h1>
    <h2>Quais dados coletamos</h2>
    <p>Ao se cadastrar na página, pedimos apenas seu <strong>nome</strong> e seu <strong>WhatsApp</strong>. Também registramos, para medir a origem dos interessados, a data do cadastro, as visitas ao site, de que campanha você veio e em quais botões clicou. Não coletamos dados biométricos nem acessamos sua câmera. O preenchimento automático é feito pelo seu próprio navegador ou aparelho.</p>
    <h2>Para que usamos</h2>
    <p>Contato comercial por WhatsApp, informações sobre o NO NEGÓCIO O.S. e condições especiais de lançamento. Não vendemos seus dados.</p>
    <h2>Base legal</h2>
    <p>Seu consentimento (LGPD, art. 7º, I), dado ao marcar a autorização no cadastro. Você pode retirá-lo a qualquer momento.</p>
    <h2>Quem acessa</h2>
    <p>Somente a equipe comercial autorizada, com acesso individual e registro das alterações. Os dados ficam em banco de dados protegido; o telefone e o nome nunca são enviados a ferramentas de anúncios ou análise.</p>
    <h2>Seus direitos</h2>
    <p>Você pode pedir acesso, correção, descadastro das mensagens e exclusão dos seus dados. Neste aparelho, use os botões abaixo. Em outro aparelho, fale com a gente{w ? <> pelo <a href={w}>WhatsApp</a></> : ''}{SITE.contato.email ? <> ou pelo e-mail {SITE.contato.email}</> : ''}.</p>
    <MeusDados />
  </div></main>);
}
