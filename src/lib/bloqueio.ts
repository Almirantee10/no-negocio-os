// Quando o servidor recusa uma gravação por assinatura inativa (erro LOS80), a tela precisa avisar — mesmo que o formulário traduza o erro.
type Ouvinte = () => void; const ouvintes = new Set<Ouvinte>();
export const aoBloquear = (f: Ouvinte) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const emitirBloqueio = () => { ouvintes.forEach((f) => f()); };
