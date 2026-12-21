export const SEGMENTOS = [
  { id: 'ar-condicionado', nome: 'Ar-condicionado e refrigeração', categorias: ['Instalação de split', 'Limpeza e higienização', 'Carga de gás', 'Manutenção corretiva', 'Manutenção preventiva (PMOC)'] },
  { id: 'eletrica', nome: 'Elétrica', categorias: ['Instalação elétrica', 'Quadro de distribuição', 'Iluminação', 'Manutenção corretiva', 'Laudo e inspeção'] },
  { id: 'hidraulica', nome: 'Encanamento e hidráulica', categorias: ['Vazamento', 'Desentupimento', 'Instalação hidráulica', 'Caixa d’água', 'Manutenção corretiva'] },
  { id: 'mecanica', nome: 'Mecânica', categorias: ['Revisão', 'Freios', 'Suspensão', 'Motor', 'Diagnóstico'] },
  { id: 'agricola', nome: 'Máquinas agrícolas', categorias: ['Revisão de máquina', 'Hidráulica', 'Motor', 'Atendimento em campo', 'Manutenção preventiva'] },
  { id: 'solar', nome: 'Energia solar', categorias: ['Instalação de sistema', 'Limpeza de painéis', 'Manutenção de inversor', 'Projeto e vistoria', 'Monitoramento'] },
  { id: 'informatica', nome: 'Informática e assistência técnica', categorias: ['Formatação e sistema', 'Troca de peças', 'Redes', 'Remoção de vírus', 'Diagnóstico'] },
  { id: 'seguranca', nome: 'Câmeras e segurança', categorias: ['Instalação de câmeras', 'Alarme', 'Controle de acesso', 'Cerca elétrica', 'Manutenção corretiva'] },
  { id: 'residencial', nome: 'Manutenção residencial', categorias: ['Pequenos reparos', 'Pintura', 'Instalações', 'Montagem', 'Manutenção geral'] },
  { id: 'industrial', nome: 'Manutenção industrial', categorias: ['Preventiva', 'Corretiva', 'Preditiva', 'Instalação de equipamentos', 'Calibração'] },
  { id: 'outro', nome: 'Outro segmento', categorias: ['Serviço padrão', 'Visita técnica', 'Manutenção', 'Instalação'] },
] as const;

export function categoriasPorSegmento(id?: string): string[] {
  const s = SEGMENTOS.find((x) => x.id === id) ?? SEGMENTOS[SEGMENTOS.length - 1];
  return [...s.categorias];
}
