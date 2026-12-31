import type { ReactNode } from 'react';

const COMUNS = ['Ordens de serviço ilimitadas', 'Orçamentos ilimitados', 'Todas as funcionalidades do sistema', 'Gestão financeira', 'Gestão de clientes e equipamentos', 'Gestão de equipe', 'Documentos personalizados', 'Assinatura eletrônica', 'Acesso pelo celular e computador'];

export function PlanoCartao({ id, nome, preco, itens, destaque, children }: { id: string; nome: string; preco: string; itens: string[]; destaque?: boolean; children: ReactNode }) {
  return (
    <article className={destaque ? 'plano plano-dest' : 'plano'} data-plano={id}>
      <div className="plano-cab"><h3>{nome}</h3>{destaque ? <span className="plano-selo">Mais completo</span> : null}</div>
      <p className="promo">{preco}<span className="mes">/mês</span></p>
      <ul className="lista">{itens.map((b) => <li key={b}>{b}</li>)}</ul>
      {children}
    </article>
  );
}

type PlanoCmp = { id: string; nome: string; preco: string; usuarios: number; fotos: number };
export function CompararPlanos({ planos }: { planos: PlanoCmp[] }) {
  const [a, b] = planos;
  return (
    <details className="comparar">
      <summary>Comparar planos</summary>
      <div className="comparar-rolagem"><table>
        <thead><tr><th scope="col"><span className="sr">Recurso</span></th><th scope="col">{a.nome}</th><th scope="col">{b.nome}</th></tr></thead>
        <tbody>
          <tr><th scope="row">Preço mensal</th><td>{a.preco}</td><td>{b.preco}</td></tr>
          <tr className="dif"><th scope="row">Usuários ativos</th><td>até {a.usuarios}</td><td>até {b.usuarios}</td></tr>
          <tr className="dif"><th scope="row">Fotos por O.S.</th><td>até {a.fotos}</td><td>até {b.fotos}</td></tr>
          {COMUNS.map((r) => <tr key={r}><th scope="row">{r}</th><td aria-label="incluído">✓</td><td aria-label="incluído">✓</td></tr>)}
        </tbody>
      </table></div>
    </details>
  );
}

// Plano VIP: só o texto comercial. Valores, limites e condições são combinados com a equipe e nunca aparecem aqui.
export function VipCartao({ children }: { children: ReactNode }) {
  return (
    <article className="plano plano-vip" data-plano="vip">
      <div className="plano-cab"><h3>VIP</h3></div>
      <p className="promo promo-vip">Personalizado</p>
      <p className="vip-valor">Valor a combinar</p>
      {children}
    </article>
  );
}
