-- Minutas (RASCUNHO) dos documentos legais, escritas a partir do funcionamento real do sistema. Pontos que dependem de dados da empresa ou de decisão
-- ficam marcados com [DEFINIR] / [CONFIRMAR] e a publicação é BLOQUEADA enquanto houver marcação ou dados oficiais faltando. Revisão jurídica obrigatória.

create or replace function public.admin_legal_publicar(p_tipo text, p_versao int) returns void language plpgsql security definer set search_path = public as $$
declare d record; c record;
begin
  if not sou_admin() then raise exception 'acesso negado'; end if;
  select * into d from documentos_legais where tipo = p_tipo and versao = p_versao;
  if not found then raise exception 'versão não encontrada'; end if;
  if d.conteudo ~ '\[(DEFINIR|CONFIRMAR)' then raise exception 'O texto ainda tem pontos marcados com [DEFINIR] ou [CONFIRMAR]. Resolva-os e passe pela revisão jurídica antes de publicar.'; end if;
  select * into c from config_legal where id = 1;
  if coalesce(c.razao_social, '') = '' or coalesce(c.cnpj, '') = '' or coalesce(c.endereco, '') = '' or coalesce(c.email_atendimento, '') = '' then
    raise exception 'Preencha os dados oficiais da empresa (razão social, CPF ou CNPJ, endereço e e-mail de atendimento) antes de publicar.'; end if;
  update documentos_legais set status = 'arquivado' where tipo = p_tipo and status = 'publicado';
  update documentos_legais set status = 'publicado', publicado_em = now(), atualizado_em = now() where id = d.id;
end $$;

insert into documentos_legais (tipo, versao, titulo, conteudo) values
('privacidade', 1, 'Política de Privacidade', $$Esta política explica, em linguagem simples, como o NO NEGÓCIO O.S. trata dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).

## Quem é o responsável

O NO NEGÓCIO O.S. é operado pela empresa identificada ao final desta página. Para assuntos de privacidade, use o e-mail de privacidade informado ali ou a área Privacidade e meus dados, dentro do aplicativo. Encarregado pelo tratamento de dados: [DEFINIR: nome e contato, ou indicar que não há obrigatoriedade].

## Dois papéis diferentes

- Controlador: tratamos como controlador os dados de quem contrata o sistema (nome, CPF ou CNPJ, e-mail, dados de cobrança e de uso da conta).
- Operador: os dados dos clientes, equipamentos, ordens de serviço, orçamentos, fotos, assinaturas e funcionários que cada empresa cadastra no sistema pertencem a essa empresa, que decide como usá-los. Nós os tratamos em nome dela, para prestar o serviço contratado.

## Quais dados tratamos

- Contratação: nome, e-mail, CPF ou CNPJ, plano e forma de pagamento escolhidos. Dados de cartão são digitados na página segura do Asaas e não passam pelo nosso sistema.
- Conta e empresa: dados cadastrais da empresa, usuários e permissões.
- Dados que a empresa cadastra: clientes, endereços, telefones, equipamentos, ordens de serviço, orçamentos, fotografias, assinaturas eletrônicas e informações financeiras.
- Registros técnicos: acessos, ações realizadas (auditoria), endereço de IP e informações do aparelho, para segurança e prevenção de fraudes.
- Site de vendas: nome e WhatsApp de quem se cadastra para receber novidades, e dados de navegação somente quando você autoriza os cookies de análise ou publicidade.

## Para que usamos e em que base legal

- Criar e manter sua conta, prestar o serviço e gerenciar a assinatura: execução de contrato (art. 7º, V).
- Processar pagamentos, emitir documentos e cumprir obrigações fiscais e legais: obrigação legal e execução de contrato (art. 7º, II e V).
- Segurança, prevenção de fraudes e registros de auditoria: legítimo interesse (art. 7º, IX).
- Atendimento e suporte: execução de contrato e legítimo interesse.
- Melhoria do sistema: legítimo interesse, com dados mínimos.
- Receber novidades e publicidade, e cookies de análise e publicidade: consentimento (art. 7º, I), separado do aceite dos Termos de Uso, que você pode retirar quando quiser.

## Com quem compartilhamos

Somente com fornecedores necessários ao funcionamento, nos limites de cada finalidade:

- Asaas: pagamentos e assinaturas.
- Supabase: banco de dados, autenticação e armazenamento de arquivos. [CONFIRMAR: região dos servidores e transferência internacional].
- Vercel: hospedagem do site e do aplicativo. [CONFIRMAR: região e transferência internacional].
- Serviço de envio de e-mails: e-mails de ativação, cobrança e avisos. [CONFIRMAR: fornecedor em uso].
- Cloudflare Turnstile: proteção contra robôs em formulários.
- Meta (Pixel) e Google (análise): somente se você autorizar os cookies correspondentes.
- Autoridades, quando a lei exigir.

Não vendemos dados pessoais nem os usamos para finalidades incompatíveis com esta política.

## Segurança

Adotamos controle de acesso por usuário e permissão, isolamento dos dados entre empresas, comunicação criptografada, proteção de arquivos, registros de auditoria e limitação de tentativas de acesso. [CONFIRMAR: backups, criptografia em repouso e monitoramento de incidentes efetivamente contratados]. Nenhum sistema é totalmente imune a riscos; em caso de incidente relevante, comunicaremos os envolvidos e a autoridade, conforme a lei.

## Por quanto tempo guardamos

Enquanto a conta estiver ativa e depois, pelo prazo necessário para cumprir obrigações legais, exercer direitos e resolver disputas. [DEFINIR: prazo de retenção após o cancelamento]. Cancelar a assinatura não apaga seus dados automaticamente: você pode pedir a exportação e, depois, a exclusão. Algumas informações precisam ser mantidas por obrigação legal (por exemplo, registros financeiros e de cobrança).

## Seus direitos

Você pode pedir: confirmação do tratamento, acesso, correção, portabilidade, anonimização, bloqueio ou exclusão quando cabível, informações sobre compartilhamento, revogação do consentimento e revisão de decisões automatizadas. Peça pela área Privacidade e meus dados no aplicativo ou pelo e-mail de privacidade. Se não resolvermos, você pode recorrer à Autoridade Nacional de Proteção de Dados (ANPD).

Se você é cliente de uma empresa que usa o NO NEGÓCIO O.S., fale primeiro com essa empresa, que é quem decide sobre os seus dados nas ordens de serviço.

## Cookies

Veja a Política de Cookies.$$),
('termos', 1, 'Termos de Uso', $$Estes Termos regem o uso do NO NEGÓCIO O.S., sistema de ordens de serviço para profissionais autônomos e pequenas empresas de serviços. Eles não limitam os direitos que a lei garante ao consumidor.

## O serviço

O NO NEGÓCIO O.S. oferece ordens de serviço, orçamentos, assinaturas eletrônicas simples, fotos, agenda, financeiro e relatórios, acessíveis pelo celular, tablet ou computador. A assinatura eletrônica do sistema é uma assinatura eletrônica simples e não substitui certificado digital ICP-Brasil. Recibos emitidos pelo sistema não são notas fiscais.

## Contratação, planos e cobrança

- Planos PRO (R$ 99,99 por mês, até 3 usuários ativos no total e 10 fotos por O.S.) e MASTER (R$ 189,99 por mês, até 10 usuários ativos no total e 20 fotos por O.S.), com as mesmas funcionalidades.
- Cobrança mensal recorrente pelo Asaas, por Pix ou cartão de crédito. O acesso é liberado após a confirmação do pagamento.
- A assinatura renova automaticamente todo mês até ser cancelada.
- Alterações de preço serão comunicadas com antecedência e não afetam o período já pago.

## Garantia de 7 dias e cancelamento

Novos assinantes dos planos PRO e MASTER têm 7 dias de garantia, contados da confirmação do pagamento ou da disponibilização do acesso, o que ocorrer por último, com reembolso integral, sem justificativa e sem taxas. Depois disso, você pode cancelar a qualquer momento para impedir novas cobranças. Detalhes na Política de Cancelamento e Reembolso. O direito de arrependimento do Código de Defesa do Consumidor (art. 49) continua garantido.

## Responsabilidades da plataforma

Manter o sistema funcionando com cuidado e segurança, proteger os dados conforme a Política de Privacidade e oferecer suporte pelo WhatsApp. Poderemos realizar manutenções, sempre que possível com aviso. [DEFINIR: meta de disponibilidade, se houver].

## Responsabilidades do usuário

Informar dados verdadeiros, manter a senha em sigilo, usar o sistema de forma lícita, ter autorização para cadastrar os dados de seus clientes e funcionários e respeitar a lei de proteção de dados em relação a eles. O conteúdo cadastrado é de responsabilidade da empresa usuária.

## Suspensão

Podemos suspender contas em caso de fraude, uso ilícito ou inadimplência, com aviso prévio sempre que possível. Em caso de inadimplência, o sistema pode ficar somente para consulta até a regularização.

## Dados, exportação e retenção

Os dados cadastrados são seus. Você pode solicitar a exportação das informações e a exclusão conforme a Política de Privacidade. Cancelar a assinatura não apaga seus dados automaticamente.

## Propriedade intelectual

O sistema, a marca e o conteúdo são de propriedade do NO NEGÓCIO O.S. O uso concedido é pessoal, não exclusivo e limitado à assinatura.

## Alterações destes Termos

Mudanças relevantes serão comunicadas e, quando exigirem novo aceite, o pediremos. Versões anteriores ficam guardadas e o aceite que você deu continua valendo com o texto da versão aceita.

## Foro

Aplica-se a lei brasileira. O consumidor pode ajuizar ação no foro do seu domicílio.$$),
('cancelamento', 1, 'Política de Cancelamento e Reembolso', $$## Garantia de 7 dias

Todo novo assinante dos planos PRO e MASTER, pessoa física ou jurídica, pode cancelar em até 7 dias e receber 100% do valor pago.

- Sem justificativa obrigatória.
- Sem contato prévio com vendedores.
- Sem exigência de uso mínimo ou máximo do aplicativo.
- Sem taxas administrativas ou multas.
- Sem condicionar a participação em grupos de WhatsApp.

O prazo conta da confirmação do pagamento ou da disponibilização do acesso, o que ocorrer por último. Direitos legais mais favoráveis ao consumidor são sempre preservados.

## Como pedir

- No aplicativo: Minha assinatura, botão Cancelar assinatura e solicitar reembolso.
- Sem acesso à conta: na página Solicitar cancelamento do site, informando o e-mail da contratação. Você recebe um link para confirmar e não precisa concluir o cadastro da empresa.

Você recebe um número de protocolo na hora.

## O que acontece depois

- A renovação automática é cancelada e novas cobranças são impedidas.
- O acesso às funcionalidades é encerrado.
- Pedimos o reembolso integral ao Asaas, pela forma de pagamento usada (Pix ou cartão).
- Você acompanha o andamento e recebe um aviso quando o reembolso for confirmado. Só informamos que foi concluído depois da confirmação do provedor de pagamentos.
- O prazo para o valor aparecer na conta ou na fatura depende da forma de pagamento e da instituição financeira.

Seus dados não são apagados automaticamente. Você pode pedir a exportação e a exclusão pela área Privacidade e meus dados.

## Cancelar depois dos 7 dias

Você pode cancelar a qualquer momento, pelo aplicativo ou pelo site, para impedir cobranças futuras. O acesso segue até o fim do período já pago. O término da garantia comercial não impede pedidos de reembolso baseados em outros direitos previstos em lei.$$),
('cookies', 1, 'Política de Cookies', $$Cookies são pequenos arquivos guardados no seu aparelho. Usamos o mínimo necessário e só ativamos os opcionais com a sua autorização.

## Necessários

Fazem o site funcionar: guardam, por exemplo, a sua escolha de tema e as suas preferências de cookies. Não podem ser desativados.

## Preferências

Lembram escolhas de aparência. [CONFIRMAR: itens efetivamente usados no site].

## Análise (somente com autorização)

[CONFIRMAR: Google Tag Manager e Google Analytics, se ativos] ajudam a entender como o site é usado. O registro de visitas do nosso CRM comercial [DEFINIR: se passará a depender do consentimento].

## Publicidade (somente com autorização)

Pixel da Meta, para medir o resultado dos nossos anúncios. Não enviamos seu nome nem telefone à Meta pelo navegador.

## Como mudar sua escolha

Use o botão Preferências de cookies no rodapé do site a qualquer momento. Você também pode bloquear cookies nas configurações do navegador.$$)
on conflict (tipo, versao) do nothing;
